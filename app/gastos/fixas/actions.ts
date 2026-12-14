"use server";

import { revalidatePath } from "next/cache";
import { sql } from "@/lib/db";
import { numero, hoje } from "@/lib/format";
import { exigirUsuario } from "@/lib/auth";
import { FORMAS } from "@/lib/fatura";
import { pagarConta, gerarContasVencidas } from "@/lib/contas-fixas";

const texto = (v: FormDataEntryValue | null) => String(v ?? "").trim();

export async function salvarConta(_: unknown, form: FormData): Promise<{ erro?: string; ok?: string }> {
  const u = await exigirUsuario("pessoal");
  const id = Number(form.get("id")) || null;
  const descricao = texto(form.get("descricao"));
  const valor = numero(form.get("valor"));
  const dia = Math.round(numero(form.get("dia")));
  if (!descricao) return { erro: "Dê um nome para a conta (ex.: Luz, Internet, Netflix)." };
  if (!(dia >= 1 && dia <= 31)) return { erro: "Dia do vencimento: de 1 a 31." };
  const forma = FORMAS.some((f) => f.id === form.get("forma")) ? String(form.get("forma")) : "pix";
  const cartao = forma === "credito" ? Number(form.get("cartao_id")) || null : null;
  if (forma === "credito" && !cartao) return { erro: "Escolha o cartão em que a conta é cobrada." };
  const v = [u.id, descricao, texto(form.get("categoria")) || "Contas da casa", valor, dia, forma, cartao, form.get("automatico") === "on"];
  if (id) {
    await sql(
      `UPDATE contas_fixas
SET descricao  = $2,
    categoria  = $3,
    valor      = $4,
    dia        = $5,
    forma      = $6,
    cartao_id  = $7,
    automatico = $8
WHERE usuario_id = $1
  AND id = $9`,
      [...v, id],
    );
  } else {
    await sql(
      `INSERT INTO contas_fixas (usuario_id, descricao, categoria, valor, dia, forma, cartao_id, automatico, inicio)
VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [...v, hoje()],
    );
  }
  await gerarContasVencidas(u.id);
  revalidatePath("/gastos", "layout");
  return { ok: id ? "Conta atualizada." : `${descricao} cadastrada.` };
}

export async function desativarConta(form: FormData) {
  const u = await exigirUsuario("pessoal");
  await sql(`UPDATE contas_fixas\nSET ativo = FALSE\nWHERE usuario_id = $1\n  AND id = $2`, [u.id, Number(form.get("id"))]);
  revalidatePath("/gastos", "layout");
}

export async function pagar(form: FormData) {
  const u = await exigirUsuario("pessoal");
  const mes = String(form.get("mes"));
  if (!/^\d{4}-\d{2}$/.test(mes)) return;
  await pagarConta(u.id, Number(form.get("id")), mes, numero(form.get("valor")));
  revalidatePath("/gastos", "layout");
}
