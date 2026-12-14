"use server";

import { revalidatePath } from "next/cache";
import { sql } from "@/lib/db";
import { exigirUsuario } from "@/lib/auth";
import { lerArquivo } from "@/lib/importar";
import { categoriaPorPalavras } from "@/lib/integracao";
import { CATEGORIAS, FORMAS } from "@/lib/fatura";
import { addDias, diffDias } from "@/lib/format";

export type Previa = {
  formato?: string;
  erro?: string;
  ignoradas?: number;
  linhas?: { id: number; data: string; descricao: string; valor: number; total: number; parcelas: number; parcela: number | null; categoria: string; forma: string | null; aviso: string | null; marcar: boolean }[];
};

export async function analisarArquivo(_: Previa, form: FormData): Promise<Previa> {
  const u = await exigirUsuario("pessoal");
  const arq = form.get("arquivo");
  if (!(arq instanceof File) || arq.size === 0) return { erro: "Escolha o arquivo da fatura ou do extrato." };
  if (arq.size > 2_000_000) return { erro: "Arquivo grande demais (máximo 2 MB)." };
  const bytes = new Uint8Array(await arq.arrayBuffer());
  let texto = new TextDecoder("utf-8").decode(bytes);
  if (texto.includes("�")) texto = new TextDecoder("latin1").decode(bytes); // bancos que exportam em ISO-8859-1
  const lido = lerArquivo(texto, arq.name);
  if (lido.erro) return { erro: lido.erro };
  const gastos = lido.linhas.filter((l) => l.valor > 0);
  if (!gastos.length) return { erro: "Não achei gastos no arquivo (só créditos, pagamentos ou estornos)." };

  const datas = gastos.map((g) => g.data).sort();
  const [existentes, historico] = await Promise.all([
    sql<{ data: string; valor: number }>(
      `SELECT TO_CHAR(data, 'YYYY-MM-DD') AS data,
       valor::float8                AS valor
FROM gastos
WHERE usuario_id = $1
  AND data BETWEEN $2 AND $3`,
      [u.id, addDias(datas[0], -4), addDias(datas[datas.length - 1], 4)],
    ),
    sql<{ d: string; categoria: string }>(
      `SELECT DISTINCT ON (LOWER(TRIM(descricao)))
       LOWER(TRIM(descricao)) AS d,
       categoria
FROM gastos
WHERE usuario_id = $1
ORDER BY LOWER(TRIM(descricao)),
         automatico,
         id DESC`,
      [u.id],
    ),
  ]);
  const cat = new Map(historico.map((h) => [h.d, h.categoria]));

  const linhas = gastos.map((g, id) => {
    const total = g.parcela === 1 && g.parcelas ? Math.round(g.valor * g.parcelas * 100) / 100 : g.valor;
    const dup = existentes.some((e) => Math.abs(diffDias(e.data, g.data)) <= 3 && (Math.abs(e.valor - g.valor) < 0.01 || Math.abs(e.valor - total) < 0.01));
    const parcelaAntiga = g.parcela !== null && g.parcela > 1;
    return {
      id,
      data: g.data,
      descricao: g.descricao,
      valor: g.valor,
      total,
      parcelas: g.parcela === 1 && g.parcelas ? g.parcelas : 1,
      parcela: g.parcela,
      categoria: cat.get(g.descricao.trim().toLowerCase()) ?? categoriaPorPalavras(g.descricao),
      forma: g.forma,
      aviso: dup ? "Parece já lançado" : parcelaAntiga ? `Parcela ${g.parcela}/${g.parcelas} de compra antiga` : g.parcela === 1 ? `Compra em ${g.parcelas}x (entra o total, parcelado)` : null,
      marcar: !dup && !parcelaAntiga,
    };
  });
  return { formato: lido.formato, linhas, ignoradas: lido.linhas.length - gastos.length };
}

export async function importarLinhas(_: { ok?: string; erro?: string }, form: FormData): Promise<{ ok?: string; erro?: string }> {
  const u = await exigirUsuario("pessoal");
  let linhas: { data: string; descricao: string; total: number; parcelas: number; categoria: string; forma: string | null }[];
  try {
    linhas = JSON.parse(String(form.get("linhas") ?? "[]"));
  } catch {
    return { erro: "Não consegui ler a seleção. Analise o arquivo de novo, por favor." };
  }
  if (!Array.isArray(linhas) || !linhas.length) return { erro: "Marque pelo menos um lançamento." };
  const destino = String(form.get("destino") ?? "");
  const cartaoId = destino.startsWith("cartao:") ? Number(destino.slice(7)) : null;
  const formaFixa = !cartaoId && FORMAS.some((f) => f.id === destino) ? destino : null;
  const formato = String(form.get("formato") ?? "arquivo").slice(0, 40);
  if (cartaoId) {
    const [ok] = await sql(`SELECT 1\nFROM cartoes\nWHERE usuario_id = $1\n  AND id = $2`, [u.id, cartaoId]);
    if (!ok) return { erro: "Cartão inválido." };
  }
  let n = 0;
  for (const l of linhas.slice(0, 1000)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(l.data) || !(l.total > 0)) continue;
    const forma = cartaoId ? "credito" : formaFixa ?? (l.forma === "pix" || l.forma === "debito" ? l.forma : "debito");
    await sql(
      `INSERT INTO gastos (data, descricao, categoria, valor, forma_pagamento, cartao_id, parcelas, observacao, usuario_id)
VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [
        l.data,
        String(l.descricao).slice(0, 120),
        CATEGORIAS.includes(l.categoria as (typeof CATEGORIAS)[number]) ? l.categoria : "Outros",
        l.total,
        forma,
        cartaoId,
        cartaoId ? Math.min(48, Math.max(1, Math.round(l.parcelas) || 1)) : 1,
        `Importado (${formato})`,
        u.id,
      ],
    );
    n++;
  }
  revalidatePath("/gastos", "layout");
  return { ok: `${n} lançamento${n === 1 ? "" : "s"} importado${n === 1 ? "" : "s"}.` };
}
