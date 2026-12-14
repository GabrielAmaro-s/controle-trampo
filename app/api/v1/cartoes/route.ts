import type { NextRequest } from "next/server";
import { sql } from "@/lib/db";
import { corpo, erro, exigirApi, json, num, str } from "@/lib/api";
import { cartoesComFatura } from "@/lib/gastos";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const u = await exigirApi(req);
  if (u instanceof Response) return u;
  return json({ cartoes: await cartoesComFatura(u.id) });
}

/** POST { nome, dia_fechamento, dia_vencimento, limite? } */
export async function POST(req: NextRequest) {
  const u = await exigirApi(req);
  if (u instanceof Response) return u;
  const b = await corpo(req);
  const nome = str(b.nome).slice(0, 60);
  const dia = (v: unknown) => {
    const n = Math.round(Number(v));
    return n >= 1 && n <= 31 ? n : null;
  };
  const fech = dia(b.dia_fechamento);
  const venc = dia(b.dia_vencimento);
  if (!nome) return erro(400, "Dê um nome ao cartão.");
  if (!fech || !venc) return erro(400, "Dias de fechamento e vencimento devem ser de 1 a 31.");
  const limite = str(b.limite) ? num(b.limite) : null;
  const [novo] = await sql<{ id: number }>(
    `INSERT INTO cartoes (usuario_id, nome, dia_fechamento, dia_vencimento, limite)
VALUES ($1, $2, $3, $4, $5)
RETURNING id`,
    [u.id, nome, fech, venc, limite],
  );
  return json({ id: novo.id }, 201);
}
