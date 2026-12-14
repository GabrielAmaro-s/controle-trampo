import type { NextRequest } from "next/server";
import { revalidatePath } from "next/cache";
import { corpo, exigirApi, json, str } from "@/lib/api";
import { lancarNotificacao } from "@/lib/notificacao-lancar";

export const dynamic = "force-dynamic";

/** Notificação de app de banco lida pelo app Android. POST { titulo, texto, app } → { tipo, mensagem } */
export async function POST(req: NextRequest) {
  const u = await exigirApi(req, "pessoal");
  if (u instanceof Response) return u;
  const b = await corpo(req);
  const r = await lancarNotificacao(u.id, { titulo: str(b.titulo), texto: str(b.texto), app: str(b.app) });
  if (r.tipo === "gasto" || r.tipo === "entrada") revalidatePath("/gastos", "layout");
  return json({ tipo: r.tipo, mensagem: r.mensagem }, r.status);
}
