import { NextResponse, type NextRequest } from "next/server";
import { revalidatePath } from "next/cache";
import { usuarioDaChave, registrarTransacao } from "@/lib/integracao";
import { usaPessoal } from "@/lib/jwt";
import { moeda } from "@/lib/format";

export const dynamic = "force-dynamic";

const resposta = (status: number, mensagem: string, extra: object = {}) =>
  NextResponse.json({ ok: status < 300, mensagem, ...extra }, { status, headers: { "Cache-Control": "no-store" } });

async function lerCorpo(req: NextRequest): Promise<Record<string, unknown>> {
  const tipo = req.headers.get("content-type") ?? "";
  try {
    if (tipo.includes("application/json")) return (await req.json()) ?? {};
    if (tipo.includes("form")) return Object.fromEntries((await req.formData()).entries());
    const txt = await req.text();
    return txt ? JSON.parse(txt) : {};
  } catch {
    return {};
  }
}

export async function POST(req: NextRequest) {
  const corpo = await lerCorpo(req);
  const auth = req.headers.get("authorization");
  const chave = auth?.replace(/^Bearer\s+/i, "") || req.headers.get("x-chave") || (typeof corpo.chave === "string" ? corpo.chave : null);
  const u = await usuarioDaChave(chave);
  if (!u) return resposta(401, "Chave inválida. Gera uma nova em Cartões e faturas no myControl.");
  if (!usaPessoal(u.modulos as "pessoal" | "profissional" | "ambos")) return resposta(403, "Tua conta não usa o controle pessoal.");

  const r = await registrarTransacao(u.id, corpo);
  if ("erro" in r) return resposta(400, r.erro);
  revalidatePath("/gastos", "layout");
  revalidatePath("/", "layout");
  const onde = r.cartao ? `no ${r.cartao}` : "no débito";
  return resposta(r.duplicado ? 200 : 201, r.duplicado ? `Já estava lançado: ${moeda(r.valor)} em ${r.descricao}` : `Lançado ${moeda(r.valor)} em ${r.descricao} ${onde} (${r.categoria})`, { id: r.id });
}

export function GET() {
  return resposta(405, "Use POST.");
}
