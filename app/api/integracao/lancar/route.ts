import { NextResponse, type NextRequest } from "next/server";
import { revalidatePath } from "next/cache";
import { sql } from "@/lib/db";
import { usuarioDaChave, categoriaPara, cartaoPara, lerValor } from "@/lib/integracao";
import { interpretar, categoriaEntrada } from "@/lib/fala";
import { usaPessoal } from "@/lib/jwt";
import { moeda, hoje } from "@/lib/format";
import { nomeForma } from "@/lib/fatura";

export const dynamic = "force-dynamic";

const resposta = (status: number, mensagem: string) =>
  new NextResponse(mensagem, { status, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });

async function lerCorpo(req: NextRequest): Promise<Record<string, unknown>> {
  try {
    const tipo = req.headers.get("content-type") ?? "";
    if (tipo.includes("form")) return Object.fromEntries((await req.formData()).entries());
    const txt = await req.text();
    if (!txt) return {};
    try {
      return JSON.parse(txt);
    } catch {
      return { texto: txt };
    }
  } catch {
    return {};
  }
}

/** Lança um gasto (ou entrada) a partir de uma frase ditada para a Siri. */
export async function POST(req: NextRequest) {
  const corpo = await lerCorpo(req);
  const chave = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "") || (typeof corpo.chave === "string" ? corpo.chave : null);
  const u = await usuarioDaChave(chave);
  if (!u) return resposta(401, "Chave inválida. Gere uma nova em Cartões e faturas no myControl.");
  if (!usaPessoal(u.modulos as "pessoal" | "profissional" | "ambos")) return resposta(403, "Sua conta não usa o controle pessoal.");

  const texto = typeof corpo.texto === "string" ? corpo.texto.trim() : "";
  if (!texto && corpo.valor == null) return resposta(200, "Conexão OK! Agora é só falar, por exemplo: gastei 30 no mercado.");
  if (texto.toLowerCase() === "texto ditado") return resposta(400, "O campo texto chegou como texto digitado. No atalho, escolha a variável Texto Ditado.");

  const cartoes = await sql<{ nome: string }>(`SELECT nome\nFROM cartoes\nWHERE usuario_id = $1\n  AND ativo`, [u.id]);
  const it = texto
    ? interpretar(texto, cartoes.map((c) => c.nome))
    : { tipo: "gasto" as const, valor: lerValor(corpo.valor), descricao: String(corpo.descricao ?? "Gasto"), forma: null, parcelas: 1 };
  if (!it.valor) return resposta(400, `Não entendi o valor em "${texto}". Tente assim: gastei 30 no mercado.`);
  if (it.valor > 1_000_000) return resposta(400, "Valor alto demais para lançar por voz.");

  if (it.tipo === "entrada") {
    const categoria = categoriaEntrada(it.descricao);
    await sql(
      `INSERT INTO entradas (usuario_id, data, descricao, categoria, valor, observacao)
VALUES ($1, $2, $3, $4, $5, 'Pela Siri')`,
      [u.id, hoje(), it.descricao, categoria, it.valor],
    );
    revalidatePath("/gastos", "layout");
    return resposta(201, `Entrada de ${moeda(it.valor)} lançada: ${it.descricao} (${categoria}).`);
  }

  let forma = it.forma ?? "pix";
  let cartao: { id: number; nome: string } | null = null;
  if (forma === "credito") {
    cartao = await cartaoPara(u.id, texto);
    if (!cartao) {
      // "no crédito" sem dizer qual: o cartão mais usado nos últimos 90 dias (ou o único)
      [cartao = null] = await sql<{ id: number; nome: string }>(
        `SELECT c.id,
       c.nome
FROM cartoes AS c
LEFT JOIN gastos AS g
       ON g.cartao_id = c.id
      AND g.data > CURRENT_DATE - 90
WHERE c.usuario_id = $1
  AND c.ativo
GROUP BY c.id,
         c.nome
ORDER BY COUNT(g.id) DESC,
         c.id
LIMIT 1`,
        [u.id],
      );
    }
    if (!cartao) forma = "debito";
  }
  const categoria = await categoriaPara(u.id, it.descricao);
  const [g] = await sql<{ id: number }>(
    `INSERT INTO gastos (data, descricao, categoria, valor, forma_pagamento, cartao_id, parcelas, observacao, automatico, usuario_id)
VALUES ($1, $2, $3, $4, $5, $6, $7, $8, TRUE, $9)
RETURNING id`,
    [hoje(), it.descricao, categoria, it.valor, forma, cartao?.id ?? null, cartao ? it.parcelas : 1, `Pela Siri: "${texto.slice(0, 120)}"`, u.id],
  );
  revalidatePath("/gastos", "layout");
  const onde = cartao ? `no ${cartao.nome}${it.parcelas > 1 ? ` em ${it.parcelas}x` : ""}` : `no ${nomeForma(forma)}`;
  return resposta(201, `Lançado ${moeda(it.valor)} em ${it.descricao} ${onde} (${categoria}).${g ? "" : ""}`);
}

export function GET() {
  return resposta(405, "Use POST.");
}
