import { NextResponse, type NextRequest } from "next/server";
import { sql } from "@/lib/db";
import { COOKIE, assinarSessao, lerSessao, usaPessoal, usaProfissional } from "@/lib/jwt";
import type { Usuario } from "@/lib/auth";

/** Respostas JSON da API do app (sem cache). */
export const json = (dados: unknown, status = 200) =>
  NextResponse.json(dados, { status, headers: { "Cache-Control": "no-store" } });
export const erro = (status: number, mensagem: string) => json({ erro: mensagem }, status);

/** Usuário da requisição: token no cabeçalho Authorization (app) ou cookie (site). */
export async function usuarioDaRequisicao(req: NextRequest): Promise<Usuario | null> {
  const bearer = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "").trim();
  const sessao = await lerSessao(bearer || req.cookies.get(COOKIE)?.value);
  if (!sessao) return null;
  const [u] = await sql<Usuario>(
    `SELECT id,
       email,
       nome,
       modulos,
       admin,
       versao_token
FROM usuarios
WHERE id = $1`,
    [Number(sessao.sub)],
  );
  if (!u || u.versao_token !== sessao.ver) return null;
  return u;
}

/** Exige login (e o módulo, se informado). Devolve o usuário ou a resposta de erro pronta. */
export async function exigirApi(req: NextRequest, modulo?: "pessoal" | "profissional"): Promise<Usuario | NextResponse> {
  const u = await usuarioDaRequisicao(req);
  if (!u) return erro(401, "Sua sessão expirou. Entre de novo.");
  if (modulo === "pessoal" && !usaPessoal(u.modulos)) return erro(403, "Sua conta não usa as finanças pessoais.");
  if (modulo === "profissional" && !usaProfissional(u.modulos)) return erro(403, "Sua conta não usa a parte profissional.");
  return u;
}

export const tokenPara = (u: Pick<Usuario, "id" | "email" | "modulos" | "versao_token">) =>
  assinarSessao({ sub: String(u.id), email: u.email, mod: u.modulos, ver: u.versao_token });

export const publico = (u: Usuario) => ({ id: u.id, email: u.email, nome: u.nome, modulos: u.modulos });

/** Lê o corpo JSON sem quebrar com corpo vazio ou inválido. */
export async function corpo(req: NextRequest): Promise<Record<string, unknown>> {
  try {
    const t = await req.text();
    return t ? (JSON.parse(t) as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

export const str = (v: unknown) => (typeof v === "string" ? v.trim() : typeof v === "number" ? String(v) : "");
/** Número vindo do app: aceita 12.5, "12,50" e "1.234,56". */
export function num(v: unknown): number {
  if (typeof v === "number") return Number.isFinite(v) ? v : 0;
  const s = str(v).replace(/[^\d,.-]/g, "");
  if (!s) return 0;
  const n = s.includes(",") ? Number(s.replace(/\./g, "").replace(",", ".")) : Number(s);
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : 0;
}
export const dataOu = (v: unknown, padrao: string) => (/^\d{4}-\d{2}-\d{2}$/.test(str(v)) ? str(v) : padrao);
