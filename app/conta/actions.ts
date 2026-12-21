"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { sql } from "@/lib/db";
import { exigirUsuario, iniciarSessao, type Usuario } from "@/lib/auth";
import { hashSenha, conferirSenha } from "@/lib/senha";
import { inicioDe, type Modulos } from "@/lib/jwt";

type R = { erro?: string; ok?: string };
const texto = (v: FormDataEntryValue | null) => String(v ?? "").trim();
const EMAIL_OK = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const RETORNO = "RETURNING id, email, nome, modulos, admin, versao_token";

export async function salvarPerfil(_: unknown, form: FormData): Promise<R> {
  const u = await exigirUsuario();
  const nome = texto(form.get("nome")) || null;
  const email = texto(form.get("email")).toLowerCase();
  if (!EMAIL_OK.test(email)) return { erro: "Informe um e-mail válido." };
  const [outro] = await sql(`SELECT 1\nFROM usuarios\nWHERE LOWER(email) = $1\n  AND id <> $2`, [email, u.id]);
  if (outro) return { erro: "Esse e-mail já está em uso." };
  const [n] = await sql<Usuario>(`UPDATE usuarios\nSET nome  = $1,\n    email = $2\nWHERE id = $3\n${RETORNO}`, [nome, email, u.id]);
  await iniciarSessao(n);
  revalidatePath("/", "layout");
  return { ok: "Dados salvos." };
}

export async function alterarSenha(_: unknown, form: FormData): Promise<R> {
  const u = await exigirUsuario();
  const atual = String(form.get("atual") ?? "");
  const nova = String(form.get("nova") ?? "");
  if (nova.length < 8) return { erro: "A nova senha precisa ter pelo menos 8 caracteres." };
  if (nova !== String(form.get("confirmar") ?? "")) return { erro: "As senhas novas não conferem." };
  const [r] = await sql<{ senha_hash: string }>(`SELECT senha_hash\nFROM usuarios\nWHERE id = $1`, [u.id]);
  if (!r || !(await conferirSenha(atual, r.senha_hash))) return { erro: "Senha atual incorreta." };
  // nova versão do token: desconecta os outros aparelhos
  const [n] = await sql<Usuario>(
    `UPDATE usuarios\nSET senha_hash   = $1,\n    versao_token = versao_token + 1\nWHERE id = $2\n${RETORNO}`,
    [await hashSenha(nova), u.id],
  );
  await iniciarSessao(n);
  return { ok: "Senha alterada. Os outros aparelhos precisam entrar de novo." };
}

export async function alterarModulos(_: unknown, form: FormData): Promise<R> {
  const u = await exigirUsuario();
  const m = texto(form.get("modulos")) as Modulos;
  if (!["pessoal", "profissional", "ambos"].includes(m)) return { erro: "Escolha uma opção." };
  const [n] = await sql<Usuario>(`UPDATE usuarios\nSET modulos = $1\nWHERE id = $2\n${RETORNO}`, [m, u.id]);
  await iniciarSessao(n);
  revalidatePath("/", "layout");
  redirect(`${inicioDe(m) === "/" ? "/conta" : "/conta"}?ok=modulos`);
}

export async function sairDeTodos() {
  const u = await exigirUsuario();
  const [n] = await sql<Usuario>(`UPDATE usuarios\nSET versao_token = versao_token + 1\nWHERE id = $1\n${RETORNO}`, [u.id]);
  await iniciarSessao(n);
  redirect("/conta?ok=sessoes");
}

export async function alternarCadastro() {
  const u = await exigirUsuario();
  if (!u.admin) return;
  await sql(
    `INSERT INTO app_config (chave, valor)
VALUES ('cadastro_aberto', '1')
ON CONFLICT (chave) DO UPDATE
SET valor = CASE WHEN app_config.valor = '1' THEN '0' ELSE '1' END`,
  );
  revalidatePath("/conta");
}

export async function salvarDadosRecibo(_: unknown, form: FormData): Promise<R> {
  const u = await exigirUsuario("profissional");
  const { salvarEmissor, GARANTIA_PADRAO } = await import("@/lib/recibo");
  const dias = Math.round(Number(texto(form.get("garantia_dias")) || "30"));
  if (!Number.isFinite(dias) || dias < 0 || dias > 3650) return { erro: "Dias de garantia: de 0 a 3650 (0 tira a garantia do recibo)." };
  const nome = texto(form.get("nome"));
  if (!nome) return { erro: "Informe o nome que vai no recibo." };
  await salvarEmissor(u.id, {
    titulo: texto(form.get("titulo")).slice(0, 40),
    nome,
    documento: texto(form.get("documento")),
    telefone: texto(form.get("telefone")),
    email: texto(form.get("email")),
    endereco: texto(form.get("endereco")),
    cidade: texto(form.get("cidade")),
    garantia_dias: dias,
    garantia_texto: texto(form.get("garantia_texto")) || GARANTIA_PADRAO,
    pix: texto(form.get("pix")).slice(0, 77),
  });
  revalidatePath("/conta");
  return { ok: "Dados do recibo salvos." };
}

export async function salvarAssinaturaRecibo(_: unknown, form: FormData): Promise<R> {
  const u = await exigirUsuario("profissional");
  const { salvarAssinatura } = await import("@/lib/recibo");
  if (form.get("remover") === "1") {
    await salvarAssinatura(u.id, null);
    revalidatePath("/conta");
    return { ok: "Assinatura removida. O recibo volta a sair com a linha para assinar à mão." };
  }
  const arquivo = form.get("arquivo");
  if (!(arquivo instanceof File) || arquivo.size === 0) return { erro: "Escolha a foto ou o arquivo da sua assinatura." };
  if (arquivo.size > 5 * 1024 * 1024) return { erro: "A imagem passa de 5 MB. Tente uma foto menor." };
  if (!/^image\/(png|jpe?g|webp|heic|heif)$/i.test(arquivo.type)) return { erro: "Use uma imagem PNG, JPG ou WEBP." };
  try {
    const { prepararAssinatura } = await import("@/lib/assinatura");
    const url = await prepararAssinatura(Buffer.from(await arquivo.arrayBuffer()));
    if (url.length > 400_000) return { erro: "Não consegui reduzir essa imagem. Tente uma foto só da assinatura, mais de perto." };
    await salvarAssinatura(u.id, url);
  } catch {
    return { erro: "Não consegui ler essa imagem. Tente outra foto, em PNG ou JPG." };
  }
  revalidatePath("/conta");
  return { ok: "Assinatura salva. Ela já sai nos próximos recibos." };
}
