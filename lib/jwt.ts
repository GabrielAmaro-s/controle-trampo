import { SignJWT, jwtVerify } from "jose";

/** Roda tanto no middleware (edge) quanto no servidor. */
export const COOKIE = "ct_sessao";
export const DURACAO_SEG = 60 * 60 * 24 * 30; // 30 dias

export type Modulos = "pessoal" | "profissional" | "ambos";
export type Sessao = { sub: string; email: string; mod: Modulos; ver: number };

const EMISSOR = "controle-trampo";

function chave(): Uint8Array {
  const s = process.env.JWT_SECRET;
  if (!s || s.length < 32) throw new Error("JWT_SECRET ausente ou curta (mínimo 32 caracteres)");
  return new TextEncoder().encode(s);
}

export async function assinarSessao(s: Sessao): Promise<string> {
  return new SignJWT({ email: s.email, mod: s.mod, ver: s.ver })
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setSubject(s.sub)
    .setIssuer(EMISSOR)
    .setIssuedAt()
    .setExpirationTime(`${DURACAO_SEG}s`)
    .sign(chave());
}

export async function lerSessao(token: string | undefined): Promise<Sessao | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, chave(), { issuer: EMISSOR, algorithms: ["HS256"] });
    if (!payload.sub || typeof payload.mod !== "string" || typeof payload.ver !== "number") return null;
    return { sub: payload.sub, email: String(payload.email ?? ""), mod: payload.mod as Modulos, ver: payload.ver };
  } catch {
    return null;
  }
}

export const usaPessoal = (m: Modulos) => m === "pessoal" || m === "ambos";
export const usaProfissional = (m: Modulos) => m === "profissional" || m === "ambos";
export const inicioDe = (m: Modulos) => (usaProfissional(m) ? "/" : "/gastos");

/** Qual módulo uma rota exige (null = qualquer usuário logado). */
export function moduloDaRota(path: string): "pessoal" | "profissional" | null {
  if (path === "/gastos/cartoes" || path.startsWith("/gastos/cartoes/")) return null; // cartões servem aos dois módulos
  if (path === "/gastos" || path.startsWith("/gastos/")) return "pessoal";
  if (path === "/" || ["/servicos", "/orcamentos", "/api/orcamento", "/clientes", "/estoque", "/relatorios", "/suprimentos", "/api/exportar", "/api/recibo"].some((p) => path === p || path.startsWith(p + "/"))) return "profissional";
  return null;
}
