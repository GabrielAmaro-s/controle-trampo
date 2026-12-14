"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { sql } from "@/lib/db";
import { numero, hoje } from "@/lib/format";
import { exigirUsuario } from "@/lib/auth";
import { buscarOrcamento } from "@/lib/orcamentos";

const texto = (v: FormDataEntryValue | null) => String(v ?? "").trim();

export async function salvarOrcamento(_: unknown, form: FormData): Promise<{ erro?: string }> {
  const u = await exigirUsuario("profissional");
  const id = Number(form.get("id")) || null;
  const cliente = texto(form.get("cliente"));
  const descricao = texto(form.get("descricao"));
  if (!cliente) return { erro: "Informe o cliente." };
  if (!descricao) return { erro: "Descreva o serviço orçado." };
  const data = /^\d{4}-\d{2}-\d{2}$/.test(String(form.get("data"))) ? String(form.get("data")) : hoje();
  const custo = numero(form.get("custo_peca"));
  const pct = numero(form.get("acrescimo_pct"));
  const vpInformado = texto(form.get("valor_peca"));
  const valorPeca = vpInformado ? numero(vpInformado) : Math.round(custo * (1 + pct / 100) * 100) / 100;
  const validade = Math.min(365, Math.max(1, Math.round(numero(form.get("validade_dias")) || 7)));
  const v = [u.id, data, cliente, texto(form.get("equipamento")) || null, descricao, texto(form.get("peca")) || null, custo, pct, valorPeca, numero(form.get("valor_servico")), validade, texto(form.get("observacao")) || null];

  let salvo = id;
  if (id) {
    await sql(
      `UPDATE orcamentos
SET data          = $2,
    cliente       = $3,
    equipamento   = $4,
    descricao     = $5,
    peca          = $6,
    custo_peca    = $7,
    acrescimo_pct = $8,
    valor_peca    = $9,
    valor_servico = $10,
    validade_dias = $11,
    observacao    = $12
WHERE usuario_id = $1
  AND id = $13`,
      [...v, id],
    );
  } else {
    const [novo] = await sql<{ id: number }>(
      `INSERT INTO orcamentos (usuario_id, numero, data, cliente, equipamento, descricao, peca, custo_peca, acrescimo_pct, valor_peca, valor_servico, validade_dias, observacao)
SELECT $1,
       COALESCE(MAX(numero), 0) + 1,
       $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12
FROM orcamentos
WHERE usuario_id = $1
RETURNING id`,
      v,
    );
    salvo = novo.id;
  }
  revalidatePath("/orcamentos", "layout");
  redirect(`/orcamentos/${salvo}?ok=1`);
}

export async function mudarSituacao(form: FormData) {
  const u = await exigirUsuario("profissional");
  const id = Number(form.get("id"));
  const situacao = String(form.get("situacao"));
  if (!id || !["pendente", "recusado"].includes(situacao)) return;
  await sql(`UPDATE orcamentos\nSET situacao = $3\nWHERE usuario_id = $1\n  AND id = $2\n  AND servico_id IS NULL`, [u.id, id, situacao]);
  revalidatePath("/orcamentos", "layout");
}

/** Cliente aprovou: vira um serviço "a receber" com os mesmos valores. */
export async function aprovarOrcamento(form: FormData) {
  const u = await exigirUsuario("profissional");
  const o = await buscarOrcamento(u.id, Number(form.get("id")));
  if (!o) return;
  if (o.servico_id) redirect(`/servicos/${o.servico_id}`);
  const [s] = await sql<{ id: number }>(
    `INSERT INTO servicos (usuario_id, data, cliente, descricao, peca, custo_peca, acrescimo_pct, valor_peca, valor_servico, outros_custos, pago, observacao, equipamento, status, status_em)
VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 0, FALSE, $10, $11, 'analise', NOW())
RETURNING id`,
    [u.id, hoje(), o.cliente, o.descricao, o.peca, o.custo_peca, o.acrescimo_pct, o.valor_peca, o.valor_servico, `Orçamento Nº ${String(o.numero).padStart(4, "0")}${o.observacao ? ` · ${o.observacao}` : ""}`, o.equipamento],
  );
  await sql(`UPDATE orcamentos\nSET situacao   = 'aprovado',\n    servico_id = $3\nWHERE usuario_id = $1\n  AND id = $2`, [u.id, o.id, s.id]);
  revalidatePath("/", "layout");
  redirect(`/servicos/${s.id}`);
}

export async function excluirOrcamento(form: FormData) {
  const u = await exigirUsuario("profissional");
  await sql(`DELETE FROM orcamentos\nWHERE usuario_id = $1\n  AND id = $2`, [u.id, Number(form.get("id"))]);
  revalidatePath("/orcamentos", "layout");
  redirect("/orcamentos");
}
