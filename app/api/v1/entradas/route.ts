import type { NextRequest } from "next/server";
import { sql } from "@/lib/db";
import { corpo, dataOu, erro, exigirApi, json, num, str } from "@/lib/api";
import { limitesMes, mesValido } from "@/lib/gastos";
import { entradas } from "@/lib/financas";
import { hoje } from "@/lib/format";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const u = await exigirApi(req, "pessoal");
  if (u instanceof Response) return u;
  const lm = limitesMes(mesValido(req.nextUrl.searchParams.get("mes") ?? undefined));
  return json({ entradas: await entradas(u.id, lm.de, lm.ate) });
}

/** POST { descricao, valor, categoria?, data?, observacao? } */
export async function POST(req: NextRequest) {
  const u = await exigirApi(req, "pessoal");
  if (u instanceof Response) return u;
  const b = await corpo(req);
  const descricao = str(b.descricao).slice(0, 200);
  const valor = num(b.valor);
  if (!descricao) return erro(400, "Descreva a entrada.");
  if (valor <= 0) return erro(400, "Informe um valor maior que zero.");
  const [novo] = await sql<{ id: number }>(
    `INSERT INTO entradas (usuario_id, data, descricao, categoria, valor, observacao)
VALUES ($1, $2, $3, $4, $5, $6)
RETURNING id`,
    [u.id, dataOu(b.data, hoje()), descricao, str(b.categoria) || "Outros", valor, str(b.observacao) || null],
  );
  return json({ id: novo.id }, 201);
}
