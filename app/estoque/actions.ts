"use server";

import { revalidatePath } from "next/cache";
import { sql } from "@/lib/db";
import { numero } from "@/lib/format";
import { exigirUsuario } from "@/lib/auth";
import { darEntrada } from "@/lib/estoque";

const texto = (v: FormDataEntryValue | null) => String(v ?? "").trim();

export async function criarItem(_: unknown, form: FormData): Promise<{ erro?: string; ok?: string }> {
  const u = await exigirUsuario("profissional");
  const nome = texto(form.get("nome"));
  if (!nome) return { erro: "Dê um nome para a peça." };
  const qtd = Math.max(0, Math.round(numero(form.get("quantidade"))));
  const custo = numero(form.get("custo"));
  const minimo = Math.max(0, Math.round(numero(form.get("minimo"))));
  const [item] = await sql<{ id: number }>(
    `INSERT INTO estoque_itens (usuario_id, nome, minimo, custo_medio)
VALUES ($1, $2, $3, $4)
RETURNING id`,
    [u.id, nome, minimo, custo],
  );
  if (qtd > 0) await darEntrada(u.id, item.id, qtd, custo, "Estoque inicial");
  revalidatePath("/estoque");
  return { ok: `${nome} cadastrada.` };
}

export async function entrada(form: FormData) {
  const u = await exigirUsuario("profissional");
  const id = Number(form.get("id"));
  const qtd = Math.round(numero(form.get("quantidade")));
  if (!id || qtd <= 0) return;
  await darEntrada(u.id, id, qtd, numero(form.get("custo")), texto(form.get("obs")) || null);
  revalidatePath("/estoque");
}

export async function ajustar(form: FormData) {
  const u = await exigirUsuario("profissional");
  const id = Number(form.get("id"));
  const qtd = Math.max(0, Math.round(numero(form.get("quantidade"))));
  const minimo = Math.max(0, Math.round(numero(form.get("minimo"))));
  const [antes] = await sql<{ quantidade: number }>(`SELECT quantidade\nFROM estoque_itens\nWHERE usuario_id = $1\n  AND id = $2`, [u.id, id]);
  if (!antes) return;
  await sql(`UPDATE estoque_itens\nSET quantidade = $3,\n    minimo     = $4\nWHERE usuario_id = $1\n  AND id = $2`, [u.id, id, qtd, minimo]);
  if (qtd !== antes.quantidade)
    await sql(`INSERT INTO estoque_movimentos (data, usuario_id, item_id, tipo, quantidade, obs)\nVALUES ((NOW() AT TIME ZONE 'America/Sao_Paulo')::date, $1, $2, 'ajuste', $3, 'Contagem manual')`, [u.id, id, qtd - antes.quantidade]);
  revalidatePath("/estoque");
}

export async function arquivar(form: FormData) {
  const u = await exigirUsuario("profissional");
  await sql(`UPDATE estoque_itens\nSET ativo = FALSE\nWHERE usuario_id = $1\n  AND id = $2`, [u.id, Number(form.get("id"))]);
  revalidatePath("/estoque");
}
