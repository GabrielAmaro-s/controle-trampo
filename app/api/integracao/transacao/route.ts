import { NextResponse, type NextRequest } from "next/server";
import { revalidatePath } from "next/cache";
import { usuarioDaChave, registrarTransacao } from "@/lib/integracao";
import { usaPessoal } from "@/lib/jwt";
import { moeda } from "@/lib/format";

export const dynamic = "force-dynamic";

let querJson = false;
/** O atalho mostra a resposta numa notificação: por padrão vai só a frase, em texto puro. */
const resposta = (status: number, mensagem: string, extra: object = {}) =>
  querJson
    ? NextResponse.json({ ok: status < 300, mensagem, ...extra }, { status, headers: { "Cache-Control": "no-store" } })
    : new NextResponse(mensagem, { status, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });

const LITERAIS: Record<string, string[]> = {
  valor: ["quantia", "amount", "valor"],
  estabelecimento: ["comerciante", "merchant", "estabelecimento"],
  cartao: ["cartão ou passe", "cartao ou passe", "card or pass", "cartão", "cartao"],
};

/** Campo que chegou com o nome da variável digitado como texto, em vez da variável. */
function campoDigitado(corpo: Record<string, unknown>): string | null {
  for (const [campo, nomes] of Object.entries(LITERAIS)) {
    const v = corpo[campo];
    if (typeof v === "string" && nomes.includes(v.trim().toLowerCase())) return `${campo} ("${v.trim()}")`;
  }
  return null;
}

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
  querJson = (req.headers.get("accept") ?? "").includes("application/json");
  const corpo = await lerCorpo(req);
  const auth = req.headers.get("authorization");
  const chave = auth?.replace(/^Bearer\s+/i, "") || req.headers.get("x-chave") || (typeof corpo.chave === "string" ? corpo.chave : null);
  const u = await usuarioDaChave(chave);
  if (!u) return resposta(401, "Chave inválida. Gere uma nova em Cartões e faturas no myControl.");
  if (!usaPessoal(u.modulos as "pessoal" | "profissional" | "ambos")) return resposta(403, "Sua conta não usa o controle pessoal.");

  const vazio = (v: unknown) => v == null || (typeof v === "string" && !v.trim());
  if (vazio(corpo.valor) && vazio(corpo.estabelecimento) && vazio(corpo.cartao))
    return resposta(200, "Conexão OK! A chave funciona. As compras vão chegar quando você pagar com o iPhone.");

  const digitado = campoDigitado(corpo);
  if (digitado) return resposta(400, `O campo ${digitado} chegou como texto digitado. No atalho, apague e escolha a variável da lista.`);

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
