import type { NextRequest } from "next/server";
import { sql } from "@/lib/db";
import { hashSenha } from "@/lib/senha";
import type { Usuario } from "@/lib/auth";
import type { Modulos } from "@/lib/jwt";
import { cadastroAberto } from "@/app/actions";
import { corpo, erro, json, publico, str, tokenPara } from "@/lib/api";

export const dynamic = "force-dynamic";
const EMAIL_OK = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** POST { nome?, email, senha, modulos } → { token, usuario } */
export async function POST(req: NextRequest) {
  if (!(await cadastroAberto())) return erro(403, "No momento não estamos abrindo novas contas.");
  const b = await corpo(req);
  const nome = str(b.nome) || null;
  const email = str(b.email).toLowerCase();
  const senha = typeof b.senha === "string" ? b.senha : "";
  const modulos = str(b.modulos) as Modulos;
  if (!EMAIL_OK.test(email)) return erro(400, "Informe um e-mail válido.");
  if (senha.length < 8) return erro(400, "A senha precisa ter pelo menos 8 caracteres.");
  if (!["pessoal", "profissional", "ambos"].includes(modulos)) return erro(400, "Escolha o que você quer usar.");
  const [existe] = await sql(`SELECT 1\nFROM usuarios\nWHERE LOWER(email) = $1`, [email]);
  if (existe) return erro(409, "Já existe uma conta com esse e-mail. Que tal entrar com ele?");
  const [primeiro] = await sql<{ n: number }>(`SELECT COUNT(*)::int AS n\nFROM usuarios`);
  const [u] = await sql<Usuario>(
    `INSERT INTO usuarios (email, nome, senha_hash, modulos, admin)
VALUES ($1, $2, $3, $4, $5)
RETURNING id, email, nome, modulos, admin, versao_token`,
    [email, nome, await hashSenha(senha), modulos, primeiro.n === 0],
  );
  await sql(`INSERT INTO taxas_cdi (usuario_id, desde, taxa_aa)\nVALUES ($1, '2000-01-01', 13.65)`, [u.id]);
  return json({ token: await tokenPara(u), usuario: publico(u) }, 201);
}
