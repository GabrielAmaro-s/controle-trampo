import type { NextRequest } from "next/server";
import { sql } from "@/lib/db";
import { erro, exigirApi, json } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const u = await exigirApi(req, "pessoal");
  if (u instanceof Response) return u;
  const id = Number((await params).id);
  const r = await sql(`DELETE FROM entradas\nWHERE id = $1\n  AND usuario_id = $2\nRETURNING id`, [id, u.id]);
  return r.length ? json({ ok: true }) : erro(404, "Entrada não encontrada.");
}
