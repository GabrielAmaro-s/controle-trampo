import type { NextRequest } from "next/server";
import { sql } from "@/lib/db";
import { corpo, erro, exigirApi, json, str } from "@/lib/api";
import { etapaValida } from "@/lib/status";

export const dynamic = "force-dynamic";

/** PATCH { pago?: boolean, status?: etapa } */
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const u = await exigirApi(req, "profissional");
  if (u instanceof Response) return u;
  const id = Number((await params).id);
  const b = await corpo(req);
  if (typeof b.pago === "boolean") await sql(`UPDATE servicos\nSET pago = $3\nWHERE usuario_id = $1\n  AND id = $2`, [u.id, id, b.pago]);
  const etapa = etapaValida(str(b.status));
  if (etapa) await sql(`UPDATE servicos\nSET status    = $3,\n    status_em = NOW()\nWHERE usuario_id = $1\n  AND id = $2`, [u.id, id, etapa]);
  const [s] = await sql(`SELECT id\nFROM servicos\nWHERE usuario_id = $1\n  AND id = $2`, [u.id, id]);
  return s ? json({ ok: true }) : erro(404, "Serviço não encontrado.");
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const u = await exigirApi(req, "profissional");
  if (u instanceof Response) return u;
  const id = Number((await params).id);
  const { devolverDoServico } = await import("@/lib/estoque");
  await devolverDoServico(u.id, id);
  const r = await sql(`DELETE FROM servicos\nWHERE usuario_id = $1\n  AND id = $2\nRETURNING id`, [u.id, id]);
  return r.length ? json({ ok: true }) : erro(404, "Serviço não encontrado.");
}
