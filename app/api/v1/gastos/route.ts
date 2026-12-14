import type { NextRequest } from "next/server";
import { sql } from "@/lib/db";
import { corpo, dataOu, erro, exigirApi, json, num, str } from "@/lib/api";
import { lancamentos, limitesMes, mesValido } from "@/lib/gastos";
import { FORMAS } from "@/lib/fatura";
import { hoje } from "@/lib/format";

export const dynamic = "force-dynamic";

/** Lançamentos do mês (parcelas de cartão contam no mês da fatura). GET ?mes=YYYY-MM */
export async function GET(req: NextRequest) {
  const u = await exigirApi(req, "pessoal");
  if (u instanceof Response) return u;
  const lm = limitesMes(mesValido(req.nextUrl.searchParams.get("mes") ?? undefined));
  return json({ lancamentos: await lancamentos(u.id, { de: lm.de, ate: lm.ate, origem: "pessoal" }) });
}

/** POST { descricao, valor, forma_pagamento, categoria?, data?, cartao_id?, parcelas?, observacao? } */
export async function POST(req: NextRequest) {
  const u = await exigirApi(req, "pessoal");
  if (u instanceof Response) return u;
  const b = await corpo(req);
  const descricao = str(b.descricao).slice(0, 200);
  const valor = num(b.valor);
  const forma = str(b.forma_pagamento);
  if (!descricao) return erro(400, "Descreva o gasto.");
  if (valor <= 0) return erro(400, "Informe um valor maior que zero.");
  if (!FORMAS.some((f) => f.id === forma)) return erro(400, "Escolha a forma de pagamento.");
  let cartaoId: number | null = Number(b.cartao_id) || null;
  let parcelas = Math.round(Number(b.parcelas) || 1);
  if (forma === "credito") {
    if (!cartaoId) return erro(400, "Escolha o cartão de crédito.");
    const [dono] = await sql(`SELECT 1\nFROM cartoes\nWHERE id = $1\n  AND usuario_id = $2`, [cartaoId, u.id]);
    if (!dono) return erro(404, "Cartão não encontrado.");
    parcelas = Math.min(48, Math.max(1, parcelas));
  } else {
    cartaoId = null;
    parcelas = 1;
  }
  const [novo] = await sql<{ id: number }>(
    `INSERT INTO gastos (data, descricao, categoria, valor, forma_pagamento, cartao_id, parcelas, observacao, usuario_id)
VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
RETURNING id`,
    [dataOu(b.data, hoje()), descricao, str(b.categoria) || "Outros", valor, forma, cartaoId, parcelas, str(b.observacao) || null, u.id],
  );
  return json({ id: novo.id }, 201);
}
