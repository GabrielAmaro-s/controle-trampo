import type { NextRequest } from "next/server";
import { sql } from "@/lib/db";
import { conferirSenha, hashSenha } from "@/lib/senha";
import type { Usuario } from "@/lib/auth";
import { corpo, erro, json, publico, str, tokenPara } from "@/lib/api";

export const dynamic = "force-dynamic";
let hashFalso: Promise<string> | null = null;

/** POST { email, senha } → { token, usuario } */
export async function POST(req: NextRequest) {
  const b = await corpo(req);
  const email = str(b.email);
  const senha = typeof b.senha === "string" ? b.senha : "";
  if (!email || !senha) return erro(400, "Preencha seu e-mail e sua senha.");
  const [u] = await sql<Usuario & { senha_hash: string }>(
    `SELECT id,
       email,
       nome,
       modulos,
       admin,
       versao_token,
       senha_hash
FROM usuarios
WHERE LOWER(email) = LOWER($1)`,
    [email],
  );
  hashFalso ??= hashSenha("senha-que-nao-existe");
  const ok = await conferirSenha(senha, u?.senha_hash ?? (await hashFalso));
  if (!u || !ok) {
    await new Promise((r) => setTimeout(r, 500));
    return erro(401, "E-mail ou senha não conferem. Confira e tente de novo.");
  }
  return json({ token: await tokenPara(u), usuario: publico(u) });
}
