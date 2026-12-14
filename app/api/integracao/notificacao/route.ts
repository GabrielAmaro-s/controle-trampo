import { NextResponse, type NextRequest } from "next/server";
import { revalidatePath } from "next/cache";
import { usuarioDaChave } from "@/lib/integracao";
import { lancarNotificacao } from "@/lib/notificacao-lancar";
import { usaPessoal } from "@/lib/jwt";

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

const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");

/**
 * Recebe a notificação de um app de banco no Android (via MacroDroid ou parecido) e lança o gasto.
 * Corpo: { texto, titulo?, app? }. Mesma chave da integração do iPhone.
 */
export async function POST(req: NextRequest) {
  const corpo = await lerCorpo(req);
  const chave = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "") || str(corpo.chave) || null;
  const u = await usuarioDaChave(chave);
  if (!u) return resposta(401, "Chave inválida. Gere uma nova em Cartões e faturas no myControl.");
  if (!usaPessoal(u.modulos as "pessoal" | "profissional" | "ambos")) return resposta(403, "Sua conta não usa o controle pessoal.");

  const r = await lancarNotificacao(u.id, { titulo: str(corpo.titulo), texto: str(corpo.texto), app: str(corpo.app) });
  if (r.tipo === "gasto" || r.tipo === "entrada") revalidatePath("/gastos", "layout");
  return resposta(r.status, r.mensagem);
}

export function GET() {
  return resposta(405, "Use POST.");
}
