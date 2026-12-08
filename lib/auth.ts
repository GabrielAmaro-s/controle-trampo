import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { sql } from "@/lib/db";
import { COOKIE, DURACAO_SEG, assinarSessao, inicioDe, lerSessao, usaPessoal, usaProfissional, type Modulos } from "@/lib/jwt";

export type Usuario = { id: number; email: string; nome: string | null; modulos: Modulos; admin: boolean; versao_token: number };

/** Usuário da requisição: JWT válido + conta existente + versão do token ainda aceita. */
export const usuarioAtual = cache(async (): Promise<Usuario | null> => {
  const sessao = await lerSessao((await cookies()).get(COOKIE)?.value);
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
});

/** Exige login (e, se informado, acesso ao módulo). Devolve o usuário. */
export async function exigirUsuario(modulo?: "pessoal" | "profissional"): Promise<Usuario> {
  const u = await usuarioAtual();
  if (!u) redirect("/login");
  if (modulo === "pessoal" && !usaPessoal(u.modulos)) redirect(inicioDe(u.modulos));
  if (modulo === "profissional" && !usaProfissional(u.modulos)) redirect(inicioDe(u.modulos));
  return u;
}

export async function iniciarSessao(u: Pick<Usuario, "id" | "email" | "modulos" | "versao_token">) {
  const token = await assinarSessao({ sub: String(u.id), email: u.email, mod: u.modulos, ver: u.versao_token });
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: DURACAO_SEG,
  });
}

export async function encerrarSessao() {
  (await cookies()).delete(COOKIE);
}
