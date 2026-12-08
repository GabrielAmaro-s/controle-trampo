"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { sql } from "@/lib/db";
import { numero, hoje } from "@/lib/format";
import { COOKIE, tokenEsperado } from "@/lib/auth";

export async function entrar(_: unknown, form: FormData): Promise<{ erro?: string; usuario?: string }> {
  const esperado = await tokenEsperado();
  if (!esperado) return { erro: "APP_PASSWORD não configurada no servidor." };
  const usuarioOk = !process.env.APP_USER || String(form.get("usuario") ?? "").trim().toLowerCase() === process.env.APP_USER.toLowerCase();
  if (!usuarioOk || String(form.get("senha") ?? "") !== process.env.APP_PASSWORD) {
    await new Promise((r) => setTimeout(r, 600));
    return { erro: "Usuário ou senha incorretos.", usuario: String(form.get("usuario") ?? "") };
  }
  (await cookies()).set(COOKIE, esperado, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 90,
  });
  redirect("/");
}

export async function sair() {
  (await cookies()).delete(COOKIE);
  redirect("/login");
}

export async function salvarServico(_: unknown, form: FormData): Promise<{ erro?: string }> {
  const id = Number(form.get("id")) || null;
  const cliente = String(form.get("cliente") ?? "").trim();
  const descricao = String(form.get("descricao") ?? "").trim();
  if (!cliente) return { erro: "Informe o cliente." };
  if (!descricao) return { erro: "Descreva o serviço." };

  const data = /^\d{4}-\d{2}-\d{2}$/.test(String(form.get("data"))) ? String(form.get("data")) : hoje();
  const peca = String(form.get("peca") ?? "").trim() || null;
  const custoPeca = numero(form.get("custo_peca"));
  const acrescimo = numero(form.get("acrescimo_pct"));
  const valorPecaInformado = String(form.get("valor_peca") ?? "").trim();
  const valorPeca = valorPecaInformado ? numero(valorPecaInformado) : Math.round(custoPeca * (1 + acrescimo / 100) * 100) / 100;
  const valorServico = numero(form.get("valor_servico"));
  const outros = numero(form.get("outros_custos"));
  const pago = form.get("pago") === "on";
  const obs = String(form.get("observacao") ?? "").trim() || null;

  const valores = [data, cliente, descricao, peca, custoPeca, acrescimo, valorPeca, valorServico, outros, pago, obs];
  if (id) {
    await sql(
      `UPDATE servicos
SET data          = $1,
    cliente       = $2,
    descricao     = $3,
    peca          = $4,
    custo_peca    = $5,
    acrescimo_pct = $6,
    valor_peca    = $7,
    valor_servico = $8,
    outros_custos = $9,
    pago          = $10,
    observacao    = $11
WHERE id = $12`,
      [...valores, id],
    );
  } else {
    await sql(
      `INSERT INTO servicos (data, cliente, descricao, peca, custo_peca, acrescimo_pct, valor_peca, valor_servico, outros_custos, pago, observacao)
VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
      valores,
    );
  }
  revalidatePath("/", "layout");
  redirect(form.get("continuar") === "1" ? `/servicos/novo?ok=${Date.now()}` : "/servicos?ok=1");
}

export async function excluirServico(form: FormData) {
  const id = Number(form.get("id"));
  if (id) await sql(`DELETE FROM servicos WHERE id = $1`, [id]);
  revalidatePath("/", "layout");
  redirect("/servicos");
}

export async function alternarPago(form: FormData) {
  const id = Number(form.get("id"));
  if (id) await sql(`UPDATE servicos SET pago = NOT pago WHERE id = $1`, [id]);
  revalidatePath("/", "layout");
}
