"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { sql } from "@/lib/db";
import { numero, hoje } from "@/lib/format";
import { FORMAS } from "@/lib/fatura";

const texto = (v: FormDataEntryValue | null) => String(v ?? "").trim();
const dia = (v: FormDataEntryValue | null) => {
  const n = Math.round(Number(v));
  return n >= 1 && n <= 31 ? n : null;
};

type Destino = "pessoal" | "empresa";

async function salvarLancamento(destino: Destino, form: FormData): Promise<{ erro?: string }> {
  const empresa = destino === "empresa";
  const id = Number(form.get("id")) || null;
  const descricao = texto(form.get("descricao"));
  const valor = numero(form.get("valor"));
  const forma = texto(form.get("forma_pagamento"));
  if (!descricao) return { erro: empresa ? "Diga o que foi comprado." : "Descreva o gasto." };
  if (valor <= 0) return { erro: "Informe um valor maior que zero." };
  if (!FORMAS.some((f) => f.id === forma)) return { erro: "Escolha a forma de pagamento." };

  const data = /^\d{4}-\d{2}-\d{2}$/.test(texto(form.get("data"))) ? texto(form.get("data")) : hoje();
  const categoria = texto(form.get("categoria")) || "Outros";
  let cartaoId: number | null = Number(form.get("cartao_id")) || null;
  let parcelas = Math.round(Number(form.get("parcelas")) || 1);
  if (forma === "credito") {
    if (!cartaoId) return { erro: "Escolha o cartão de crédito." };
    parcelas = Math.min(48, Math.max(1, parcelas));
  } else {
    parcelas = 1;
    cartaoId = null;
  }
  const obs = texto(form.get("observacao")) || null;

  if (empresa) {
    const fornecedor = texto(form.get("fornecedor")) || null;
    const qtd = numero(form.get("quantidade")) > 0 ? numero(form.get("quantidade")) : 1;
    const valores = [data, descricao, categoria, valor, forma, cartaoId, parcelas, obs, fornecedor, qtd];
    if (id) {
      await sql(
        `UPDATE suprimentos
SET data            = $1,
    descricao       = $2,
    categoria       = $3,
    valor           = $4,
    forma_pagamento = $5,
    cartao_id       = $6,
    parcelas        = $7,
    observacao      = $8,
    fornecedor      = $9,
    quantidade      = $10
WHERE id = $11`,
        [...valores, id],
      );
    } else {
      await sql(
        `INSERT INTO suprimentos (data, descricao, categoria, valor, forma_pagamento, cartao_id, parcelas, observacao, fornecedor, quantidade)
VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
        valores,
      );
    }
  } else {
    const valores = [data, descricao, categoria, valor, forma, cartaoId, parcelas, obs];
    if (id) {
      await sql(
        `UPDATE gastos
SET data            = $1,
    descricao       = $2,
    categoria       = $3,
    valor           = $4,
    forma_pagamento = $5,
    cartao_id       = $6,
    parcelas        = $7,
    observacao      = $8
WHERE id = $9`,
        [...valores, id],
      );
    } else {
      await sql(
        `INSERT INTO gastos (data, descricao, categoria, valor, forma_pagamento, cartao_id, parcelas, observacao)
VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        valores,
      );
    }
  }
  revalidatePath("/", "layout");
  const base = empresa ? "/suprimentos" : "/gastos";
  redirect(form.get("continuar") === "1" ? `${base}/novo?ok=${Date.now()}` : `${base}?mes=${data.slice(0, 7)}&ok=1`);
}

export async function salvarGasto(_: unknown, form: FormData) {
  return salvarLancamento("pessoal", form);
}

export async function salvarSuprimento(_: unknown, form: FormData) {
  return salvarLancamento("empresa", form);
}

export async function excluirSuprimento(form: FormData) {
  const id = Number(form.get("id"));
  if (id) await sql(`DELETE FROM suprimentos WHERE id = $1`, [id]);
  revalidatePath("/", "layout");
  redirect("/suprimentos/lancamentos");
}

export async function excluirGasto(form: FormData) {
  const id = Number(form.get("id"));
  if (id) await sql(`DELETE FROM gastos WHERE id = $1`, [id]);
  revalidatePath("/gastos", "layout");
  redirect("/gastos/lancamentos");
}

export async function salvarCartao(_: unknown, form: FormData): Promise<{ erro?: string }> {
  const id = Number(form.get("id")) || null;
  const nome = texto(form.get("nome"));
  const fech = dia(form.get("dia_fechamento"));
  const venc = dia(form.get("dia_vencimento"));
  const limiteTxt = texto(form.get("limite"));
  const limite = limiteTxt ? numero(limiteTxt) : null;
  if (!nome) return { erro: "Dê um nome ao cartão." };
  if (!fech || !venc) return { erro: "Dias de fechamento e vencimento devem ser de 1 a 31." };
  const ativo = id ? form.get("ativo") === "on" : true;
  if (id) {
    await sql(
      `UPDATE cartoes
SET nome           = $1,
    dia_fechamento = $2,
    dia_vencimento = $3,
    limite         = $4,
    ativo          = $5
WHERE id = $6`,
      [nome, fech, venc, limite, ativo, id],
    );
  } else {
    await sql(`INSERT INTO cartoes (nome, dia_fechamento, dia_vencimento, limite)\nVALUES ($1, $2, $3, $4)`, [nome, fech, venc, limite]);
  }
  revalidatePath("/gastos", "layout");
  redirect("/gastos/cartoes");
}

export async function excluirCartao(form: FormData) {
  const id = Number(form.get("id"));
  if (id) await sql(`DELETE FROM cartoes WHERE id = $1`, [id]);
  revalidatePath("/gastos", "layout");
  redirect("/gastos/cartoes");
}

export async function alternarFaturaPaga(form: FormData) {
  const id = Number(form.get("cartao_id"));
  const comp = texto(form.get("competencia"));
  if (!id || !/^\d{4}-\d{2}$/.test(comp)) return;
  const apagou = await sql(`DELETE FROM faturas_pagas\nWHERE cartao_id = $1\n  AND competencia = $2\nRETURNING cartao_id`, [id, `${comp}-01`]);
  if (!apagou.length) await sql(`INSERT INTO faturas_pagas (cartao_id, competencia)\nVALUES ($1, $2)`, [id, `${comp}-01`]);
  revalidatePath("/gastos", "layout");
}
