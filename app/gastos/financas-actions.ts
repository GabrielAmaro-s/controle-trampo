"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { sql } from "@/lib/db";
import { numero, hoje } from "@/lib/format";
import { exigirUsuario } from "@/lib/auth";

const texto = (v: FormDataEntryValue | null) => String(v ?? "").trim();
const dataOuHoje = (v: FormDataEntryValue | null) => (/^\d{4}-\d{2}-\d{2}$/.test(texto(v)) ? texto(v) : hoje());

export async function salvarEntrada(_: unknown, form: FormData): Promise<{ erro?: string }> {
  const u = await exigirUsuario("pessoal");
  const id = Number(form.get("id")) || null;
  const descricao = texto(form.get("descricao"));
  const valor = numero(form.get("valor"));
  if (!descricao) return { erro: "Descreva a entrada." };
  if (valor <= 0) return { erro: "Informe um valor maior que zero." };
  const data = dataOuHoje(form.get("data"));
  const valores = [data, descricao, texto(form.get("categoria")) || "Outros", valor, texto(form.get("observacao")) || null];
  if (id) {
    await sql(
      `UPDATE entradas
SET data       = $1,
    descricao  = $2,
    categoria  = $3,
    valor      = $4,
    observacao = $5
WHERE id = $6
  AND usuario_id = $7`,
      [...valores, id, u.id],
    );
  } else {
    await sql(`INSERT INTO entradas (data, descricao, categoria, valor, observacao, usuario_id)\nVALUES ($1, $2, $3, $4, $5, $6)`, [...valores, u.id]);
  }
  revalidatePath("/gastos", "layout");
  redirect(`/gastos/entradas?mes=${data.slice(0, 7)}&ok=1`);
}

export async function excluirEntrada(form: FormData) {
  const u = await exigirUsuario("pessoal");
  const id = Number(form.get("id"));
  if (id) await sql(`DELETE FROM entradas\nWHERE id = $1\n  AND usuario_id = $2`, [id, u.id]);
  revalidatePath("/gastos", "layout");
  redirect("/gastos/entradas");
}

export async function salvarMovimento(_: unknown, form: FormData): Promise<{ erro?: string }> {
  const u = await exigirUsuario("pessoal");
  const tipo = texto(form.get("tipo"));
  const valor = numero(form.get("valor"));
  if (tipo !== "aporte" && tipo !== "resgate") return { erro: "Escolha aporte ou resgate." };
  if (valor <= 0) return { erro: "Informe um valor maior que zero." };
  const data = dataOuHoje(form.get("data"));
  if (data > hoje()) return { erro: "A data não pode ser no futuro." };
  await sql(`INSERT INTO reserva_movimentos (data, tipo, valor, observacao, usuario_id)\nVALUES ($1, $2, $3, $4, $5)`, [data, tipo, valor, texto(form.get("observacao")) || null, u.id]);
  revalidatePath("/gastos", "layout");
  redirect("/gastos/reserva?ok=1");
}

export async function excluirMovimento(form: FormData) {
  const u = await exigirUsuario("pessoal");
  const id = Number(form.get("id"));
  if (id) await sql(`DELETE FROM reserva_movimentos\nWHERE id = $1\n  AND usuario_id = $2`, [id, u.id]);
  revalidatePath("/gastos", "layout");
  redirect("/gastos/reserva");
}

export async function salvarConfigReserva(_: unknown, form: FormData): Promise<{ erro?: string; ok?: boolean }> {
  const u = await exigirUsuario("pessoal");
  const pct = numero(form.get("pct"));
  if (pct <= 0 || pct > 300) return { erro: "Percentual do CDI deve ficar entre 1% e 300%." };
  const isento = form.get("isento") === "on" ? "1" : "0";
  await sql(
    `INSERT INTO config (usuario_id, chave, valor)
VALUES ($3, 'reserva_pct_cdi', $1), ($3, 'reserva_isento', $2)
ON CONFLICT (usuario_id, chave) DO UPDATE
SET valor = EXCLUDED.valor`,
    [String(pct), isento, u.id],
  );
  revalidatePath("/gastos", "layout");
  return { ok: true };
}

export async function salvarTaxaCdi(_: unknown, form: FormData): Promise<{ erro?: string; ok?: boolean }> {
  const u = await exigirUsuario("pessoal");
  const taxa = numero(form.get("taxa"));
  const desde = dataOuHoje(form.get("desde"));
  if (taxa <= 0 || taxa > 100) return { erro: "Informe o CDI ao ano, por exemplo 13,65." };
  await sql(
    `INSERT INTO taxas_cdi (usuario_id, desde, taxa_aa)
VALUES ($3, $1, $2)
ON CONFLICT (usuario_id, desde) DO UPDATE
SET taxa_aa = EXCLUDED.taxa_aa`,
    [desde, taxa, u.id],
  );
  revalidatePath("/gastos", "layout");
  return { ok: true };
}

export async function excluirTaxaCdi(form: FormData) {
  const u = await exigirUsuario("pessoal");
  const desde = texto(form.get("desde"));
  const [{ n }] = await sql<{ n: number }>(`SELECT COUNT(*)::int AS n\nFROM taxas_cdi\nWHERE usuario_id = $1`, [u.id]);
  if (n > 1 && desde) await sql(`DELETE FROM taxas_cdi\nWHERE usuario_id = $1\n  AND desde = $2`, [u.id, desde]);
  revalidatePath("/gastos", "layout");
}
