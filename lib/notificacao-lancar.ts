import { sql } from "@/lib/db";
import { categoriaPara, cartaoPara, cartaoMaisUsado } from "@/lib/integracao";
import { interpretarNotificacao } from "@/lib/notificacao";
import { moeda, hoje } from "@/lib/format";
import { nomeForma } from "@/lib/fatura";

export type ResultadoNotificacao = { status: number; mensagem: string; tipo: "gasto" | "entrada" | "ignorado" | "repetido" | "teste" | "erro" };

/**
 * Lança a compra (ou Pix recebido) descrita numa notificação de app de banco.
 * Usado pelo MacroDroid (/api/integracao/notificacao) e pelo app Android (/api/v1/notificacao).
 */
export async function lancarNotificacao(uid: number, dados: { titulo?: string; texto?: string; app?: string }): Promise<ResultadoNotificacao> {
  const app = (dados.app ?? "").trim().slice(0, 60);
  const texto = [dados.titulo, dados.texto].map((x) => (x ?? "").trim()).filter(Boolean).join(" · ").slice(0, 600);
  if (!texto) return { status: 200, tipo: "teste", mensagem: "Conexão OK! As compras vão chegar quando o banco mandar a notificação." };
  if (/\[(notification|not_title|app_name)[^\]]*\]/i.test(texto))
    return { status: 400, tipo: "erro", mensagem: "O texto chegou com o nome da variável. Confira a mensagem configurada no app de automação." };

  const n = interpretarNotificacao(texto);
  if (n.tipo === "ignorar") return { status: 200, tipo: "ignorado", mensagem: `Ignorado: ${n.motivo}.` };

  const [repetido] = await sql(
    `SELECT 1
FROM ${n.tipo === "entrada" ? "entradas" : "gastos"}
WHERE usuario_id = $1
  AND valor = $2
  AND LOWER(descricao) = LOWER($3)
  AND criado_em > NOW() - INTERVAL '3 minutes'`,
    [uid, n.valor, n.descricao],
  );
  if (repetido) return { status: 200, tipo: "repetido", mensagem: `Já estava lançado: ${moeda(n.valor)} em ${n.descricao}.` };

  const origem = `Notificação${app ? ` do ${app}` : ""}`;
  if (n.tipo === "entrada") {
    await sql(`INSERT INTO entradas (usuario_id, data, descricao, categoria, valor, observacao)\nVALUES ($1, $2, $3, 'Extra', $4, $5)`, [uid, hoje(), n.descricao, n.valor, origem]);
    return { status: 201, tipo: "entrada", mensagem: `Entrada de ${moeda(n.valor)} lançada: ${n.descricao}.` };
  }

  let forma: string = n.forma;
  let cartao: { id: number; nome: string } | null = null;
  if (forma === "credito") {
    cartao = (await cartaoPara(uid, `${app} ${texto}`)) ?? (await cartaoMaisUsado(uid));
    if (!cartao) forma = "debito";
  }
  const categoria = await categoriaPara(uid, n.descricao);
  await sql(
    `INSERT INTO gastos (data, descricao, categoria, valor, forma_pagamento, cartao_id, parcelas, observacao, automatico, usuario_id)
VALUES ($1, $2, $3, $4, $5, $6, 1, $7, TRUE, $8)`,
    [hoje(), n.descricao, categoria, n.valor, forma, cartao?.id ?? null, `${origem}: "${texto.slice(0, 140)}"`, uid],
  );
  return { status: 201, tipo: "gasto", mensagem: `Lançado ${moeda(n.valor)} em ${n.descricao} ${cartao ? `no ${cartao.nome}` : `no ${nomeForma(forma)}`} (${categoria}).` };
}
