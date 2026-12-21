"use server";

import { etapaValida } from "@/lib/status";
import { documentoCliente } from "@/lib/cpf";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { sql } from "@/lib/db";
import { numero, hoje } from "@/lib/format";
import { exigirUsuario, iniciarSessao, encerrarSessao, type Usuario } from "@/lib/auth";
import { hashSenha, conferirSenha } from "@/lib/senha";
import { inicioDe, type Modulos } from "@/lib/jwt";

const texto = (v: FormDataEntryValue | null) => String(v ?? "").trim();
const espera = (ms: number) => new Promise((r) => setTimeout(r, ms));
const EMAIL_OK = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
// hash fixo para comparar quando o e-mail não existe (mesmo tempo de resposta)
let hashFalso: Promise<string> | null = null;

type UsuarioComSenha = Usuario & { senha_hash: string };

export async function entrar(_: unknown, form: FormData): Promise<{ erro?: string; email?: string }> {
  const email = texto(form.get("email"));
  const senha = String(form.get("senha") ?? "");
  if (!email || !senha) return { erro: "Preencha seu e-mail e sua senha.", email };

  const [u] = await sql<UsuarioComSenha>(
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
    await espera(500);
    return { erro: "E-mail ou senha não conferem. Confira e tente de novo.", email };
  }
  await iniciarSessao(u);
  redirect(inicioDe(u.modulos));
}

export async function cadastroAberto(): Promise<boolean> {
  const [r] = await sql<{ usuarios: number; aberto: string | null }>(
    `SELECT (SELECT COUNT(*) FROM usuarios)::int                                 AS usuarios,
       (SELECT valor FROM app_config WHERE chave = 'cadastro_aberto')         AS aberto`,
  );
  return r.usuarios === 0 || r.aberto === "1";
}

type EstadoCadastro = { erro?: string; nome?: string; email?: string; modulos?: string; tentativa?: number };

export async function cadastrar(_: unknown, form: FormData): Promise<EstadoCadastro> {
  const r = await cadastrarInterno(form);
  return r ? { ...r, nome: texto(form.get("nome")), email: texto(form.get("email")), modulos: texto(form.get("modulos")), tentativa: Date.now() } : {};
}

async function cadastrarInterno(form: FormData): Promise<{ erro: string } | void> {
  if (!(await cadastroAberto())) return { erro: "Os cadastros estão fechados no momento." };
  const nome = texto(form.get("nome")) || null;
  const email = texto(form.get("email")).toLowerCase();
  const senha = String(form.get("senha") ?? "");
  const confirmar = String(form.get("confirmar") ?? "");
  const modulos = texto(form.get("modulos")) as Modulos;
  if (!EMAIL_OK.test(email)) return { erro: "Informe um e-mail válido." };
  if (senha.length < 8) return { erro: "A senha precisa ter pelo menos 8 caracteres." };
  if (senha !== confirmar) return { erro: "As senhas não conferem." };
  if (!["pessoal", "profissional", "ambos"].includes(modulos)) return { erro: "Escolha o que você quer usar." };

  const [existe] = await sql(`SELECT 1\nFROM usuarios\nWHERE LOWER(email) = $1`, [email]);
  if (existe) return { erro: "Já existe uma conta com esse e-mail. Que tal entrar com ele?" };

  const [primeiro] = await sql<{ n: number }>(`SELECT COUNT(*)::int AS n\nFROM usuarios`);
  const [u] = await sql<Usuario>(
    `INSERT INTO usuarios (email, nome, senha_hash, modulos, admin)
VALUES ($1, $2, $3, $4, $5)
RETURNING id, email, nome, modulos, admin, versao_token`,
    [email, nome, await hashSenha(senha), modulos, primeiro.n === 0],
  );
  await sql(`INSERT INTO taxas_cdi (usuario_id, desde, taxa_aa)\nVALUES ($1, '2000-01-01', 13.65)`, [u.id]);
  await iniciarSessao(u);
  redirect(inicioDe(u.modulos));
}

export async function sair() {
  await encerrarSessao();
  redirect("/login");
}

export async function salvarServico(_: unknown, form: FormData): Promise<{ erro?: string }> {
  const u = await exigirUsuario("profissional");
  const id = Number(form.get("id")) || null;
  const cliente = texto(form.get("cliente"));
  const descricao = texto(form.get("descricao"));
  if (!cliente) return { erro: "Informe o cliente." };
  if (!descricao) return { erro: "Descreva o serviço." };

  const data = /^\d{4}-\d{2}-\d{2}$/.test(String(form.get("data"))) ? String(form.get("data")) : hoje();
  const peca = texto(form.get("peca")) || null;
  const custoPeca = numero(form.get("custo_peca"));
  const acrescimo = numero(form.get("acrescimo_pct"));
  const valorPecaInformado = texto(form.get("valor_peca"));
  const valorPeca = valorPecaInformado ? numero(valorPecaInformado) : Math.round(custoPeca * (1 + acrescimo / 100) * 100) / 100;
  const valorServico = numero(form.get("valor_servico"));
  const outros = numero(form.get("outros_custos"));
  const pago = form.get("pago") === "on";
  const obs = texto(form.get("observacao")) || null;
  const equipamento = texto(form.get("equipamento")) || null;
  const status = etapaValida(form.get("status")) ?? "entregue";
  const telefone = texto(form.get("telefone")).replace(/[^\d+() -]/g, "").slice(0, 25) || null;
  const doc = documentoCliente(form.get("cpf"));
  if ("erro" in doc) return { erro: doc.erro };
  const cpf = doc.ok;

  const valores = [u.id, data, cliente, descricao, peca, custoPeca, acrescimo, valorPeca, valorServico, outros, pago, obs, equipamento, status, telefone, cpf];
  let salvoId = id;
  if (id) {
    await sql(
      `UPDATE servicos
SET data          = $2,
    cliente       = $3,
    descricao     = $4,
    peca          = $5,
    custo_peca    = $6,
    acrescimo_pct = $7,
    valor_peca    = $8,
    valor_servico = $9,
    outros_custos = $10,
    pago          = $11,
    observacao    = $12,
    equipamento   = $13,
    status_em     = CASE WHEN status <> $14 THEN NOW() ELSE status_em END,
    status        = $14,
    telefone      = $15,
    cpf           = $16
WHERE usuario_id = $1
  AND id = $17`,
      [...valores, id],
    );
  } else {
    const [novo] = await sql<{ id: number }>(
      `INSERT INTO servicos (usuario_id, data, cliente, descricao, peca, custo_peca, acrescimo_pct, valor_peca, valor_servico, outros_custos, pago, observacao, equipamento, status, telefone, cpf, status_em)
VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, NOW())
RETURNING id`,
      valores,
    );
    salvoId = novo.id;
  }
  const itemEstoque = Number(form.get("estoque_item")) || null;
  if (itemEstoque && salvoId) {
    const { baixarParaServico } = await import("@/lib/estoque");
    await baixarParaServico(u.id, itemEstoque, salvoId);
  }
  revalidatePath("/", "layout");
  const depois = form.get("continuar");
  if (depois === "recibo") redirect(`/servicos/${salvoId}?recibo=1`);
  redirect(depois === "1" ? `/servicos/novo?ok=${Date.now()}` : "/servicos?ok=1");
}

export async function excluirServico(form: FormData) {
  const u = await exigirUsuario("profissional");
  const id = Number(form.get("id"));
  if (id) {
    const { devolverDoServico } = await import("@/lib/estoque");
    await devolverDoServico(u.id, id);
    await sql(`DELETE FROM servicos\nWHERE usuario_id = $1\n  AND id = $2`, [u.id, id]);
  }
  revalidatePath("/", "layout");
  redirect("/servicos");
}

export async function alternarPago(form: FormData) {
  const u = await exigirUsuario("profissional");
  const id = Number(form.get("id"));
  if (id) await sql(`UPDATE servicos\nSET pago = NOT pago\nWHERE usuario_id = $1\n  AND id = $2`, [u.id, id]);
  revalidatePath("/", "layout");
}

/** Muda a etapa do serviço (botões rápidos na tela do serviço). */
export async function mudarStatus(form: FormData) {
  const u = await exigirUsuario("profissional");
  const id = Number(form.get("id"));
  const status = etapaValida(form.get("status"));
  if (!id || !status) return;
  await sql(
    `UPDATE servicos
SET status    = $3,
    status_em = NOW()
WHERE usuario_id = $1
  AND id = $2`,
    [u.id, id, status],
  );
  revalidatePath("/", "layout");
}

/** Cria (ou mantém) o link público para o cliente acompanhar o serviço. */
export async function gerarAcompanhamento(form: FormData) {
  const u = await exigirUsuario("profissional");
  const id = Number(form.get("id"));
  if (!id) return;
  const { randomBytes } = await import("node:crypto");
  await sql(
    `UPDATE servicos
SET acompanhamento = COALESCE(acompanhamento, $3)
WHERE usuario_id = $1
  AND id = $2`,
    [u.id, id, randomBytes(9).toString("base64url")],
  );
  revalidatePath(`/servicos/${id}`);
}

export async function desligarAcompanhamento(form: FormData) {
  const u = await exigirUsuario("profissional");
  const id = Number(form.get("id"));
  if (!id) return;
  await sql(
    `UPDATE servicos
SET acompanhamento = NULL
WHERE usuario_id = $1
  AND id = $2`,
    [u.id, id],
  );
  revalidatePath(`/servicos/${id}`);
}
