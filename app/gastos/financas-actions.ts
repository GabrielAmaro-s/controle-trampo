"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { sql } from "@/lib/db";
import { numero, hoje } from "@/lib/format";

const texto = (v: FormDataEntryValue | null) => String(v ?? "").trim();
const dataOuHoje = (v: FormDataEntryValue | null) => (/^\d{4}-\d{2}-\d{2}$/.test(texto(v)) ? texto(v) : hoje());

export async function salvarEntrada(_: unknown, form: FormData): Promise<{ erro?: string }> {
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
WHERE id = $6`,
      [...valores, id],
    );
  } else {
    await sql(`INSERT INTO entradas (data, descricao, categoria, valor, observacao)\nVALUES ($1, $2, $3, $4, $5)`, valores);
  }
  revalidatePath("/gastos", "layout");
  redirect(`/gastos/entradas?mes=${data.slice(0, 7)}&ok=1`);
}

export async function excluirEntrada(form: FormData) {
  const id = Number(form.get("id"));
  if (id) await sql(`DELETE FROM entradas WHERE id = $1`, [id]);
  revalidatePath("/gastos", "layout");
  redirect("/gastos/entradas");
}

export async function salvarMovimento(_: unknown, form: FormData): Promise<{ erro?: string }> {
  const tipo = texto(form.get("tipo"));
  const valor = numero(form.get("valor"));
  if (tipo !== "aporte" && tipo !== "resgate") return { erro: "Escolha aporte ou resgate." };
  if (valor <= 0) return { erro: "Informe um valor maior que zero." };
  const data = dataOuHoje(form.get("data"));
  if (data > hoje()) return { erro: "A data não pode ser no futuro." };
  await sql(`INSERT INTO reserva_movimentos (data, tipo, valor, observacao)\nVALUES ($1, $2, $3, $4)`, [data, tipo, valor, texto(form.get("observacao")) || null]);
  revalidatePath("/gastos", "layout");
  redirect("/gastos/reserva?ok=1");
}

export async function excluirMovimento(form: FormData) {
  const id = Number(form.get("id"));
  if (id) await sql(`DELETE FROM reserva_movimentos WHERE id = $1`, [id]);
  revalidatePath("/gastos", "layout");
  redirect("/gastos/reserva");
}

export async function salvarConfigReserva(_: unknown, form: FormData): Promise<{ erro?: string; ok?: boolean }> {
  const pct = numero(form.get("pct"));
  if (pct <= 0 || pct > 300) return { erro: "Percentual do CDI deve ficar entre 1% e 300%." };
  const isento = form.get("isento") === "on" ? "1" : "0";
  await sql(
    `INSERT INTO config (chave, valor)
VALUES ('reserva_pct_cdi', $1), ('reserva_isento', $2)
ON CONFLICT (chave) DO UPDATE
SET valor = EXCLUDED.valor`,
    [String(pct), isento],
  );
  revalidatePath("/gastos", "layout");
  return { ok: true };
}

export async function salvarTaxaCdi(_: unknown, form: FormData): Promise<{ erro?: string; ok?: boolean }> {
  const taxa = numero(form.get("taxa"));
  const desde = dataOuHoje(form.get("desde"));
  if (taxa <= 0 || taxa > 100) return { erro: "Informe o CDI ao ano, por exemplo 13,65." };
  await sql(
    `INSERT INTO taxas_cdi (desde, taxa_aa)
VALUES ($1, $2)
ON CONFLICT (desde) DO UPDATE
SET taxa_aa = EXCLUDED.taxa_aa`,
    [desde, taxa],
  );
  revalidatePath("/gastos", "layout");
  return { ok: true };
}

export async function excluirTaxaCdi(form: FormData) {
  const desde = texto(form.get("desde"));
  const [{ n }] = await sql<{ n: number }>(`SELECT COUNT(*)::int AS n\nFROM taxas_cdi`);
  if (n > 1 && desde) await sql(`DELETE FROM taxas_cdi WHERE desde = $1`, [desde]);
  revalidatePath("/gastos", "layout");
}
