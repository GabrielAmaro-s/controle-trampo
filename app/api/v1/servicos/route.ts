import type { NextRequest } from "next/server";
import { sql, SELECT_SERVICO, type Servico } from "@/lib/db";
import { documentoCliente } from "@/lib/cpf";
import { corpo, dataOu, erro, exigirApi, json, num, str } from "@/lib/api";
import { etapaValida } from "@/lib/status";
import { hoje } from "@/lib/format";

export const dynamic = "force-dynamic";

/** GET ?q=busca&status=pendente|pago → últimos 200 serviços e o resumo do mês. */
export async function GET(req: NextRequest) {
  const u = await exigirApi(req, "profissional");
  if (u instanceof Response) return u;
  const sp = req.nextUrl.searchParams;
  const params: unknown[] = [u.id];
  const f: string[] = [];
  const q = sp.get("q")?.trim();
  if (q) {
    params.push(`%${q}%`);
    f.push(`(cliente ILIKE $${params.length} OR descricao ILIKE $${params.length} OR equipamento ILIKE $${params.length})`);
  }
  if (sp.get("status") === "pendente") f.push("NOT pago");
  if (sp.get("status") === "pago") f.push("pago");
  const servicos = await sql<Servico>(`${SELECT_SERVICO}${f.map((x) => `\n  AND ${x}`).join("")}\nORDER BY data DESC, id DESC\nLIMIT 200`, params);
  const mes = hoje().slice(0, 7);
  const [resumo] = await sql<{ total: number; lucro: number; a_receber: number; qtd: number }>(
    `SELECT COALESCE(SUM(valor_peca + valor_servico) FILTER (WHERE TO_CHAR(data, 'YYYY-MM') = $2), 0)::float8                          AS total,
       COALESCE(SUM(valor_peca + valor_servico - custo_peca - outros_custos) FILTER (WHERE TO_CHAR(data, 'YYYY-MM') = $2), 0)::float8 AS lucro,
       COALESCE(SUM(valor_peca + valor_servico) FILTER (WHERE NOT pago), 0)::float8                                                AS a_receber,
       (COUNT(*) FILTER (WHERE TO_CHAR(data, 'YYYY-MM') = $2))::int                                                                AS qtd
FROM servicos
WHERE usuario_id = $1`,
    [u.id, mes],
  );
  return json({ servicos, resumo: { mes, ...resumo } });
}

/** POST { cliente, descricao, valor_servico, peca?, custo_peca?, valor_peca?, outros_custos?, pago?, equipamento?, telefone?, cpf?, status?, data?, observacao? } */
export async function POST(req: NextRequest) {
  const u = await exigirApi(req, "profissional");
  if (u instanceof Response) return u;
  const b = await corpo(req);
  const cliente = str(b.cliente).slice(0, 120);
  const descricao = str(b.descricao).slice(0, 300);
  if (!cliente) return erro(400, "Informe o cliente.");
  if (!descricao) return erro(400, "Descreva o serviço.");
  const doc = documentoCliente(b.cpf);
  if ("erro" in doc) return erro(400, doc.erro);
  const custoPeca = num(b.custo_peca);
  const valorPeca = str(b.valor_peca) ? num(b.valor_peca) : custoPeca;
  const [novo] = await sql<{ id: number }>(
    `INSERT INTO servicos (usuario_id, data, cliente, descricao, peca, custo_peca, acrescimo_pct, valor_peca, valor_servico, outros_custos, pago, observacao, equipamento, status, telefone, cpf, status_em)
VALUES ($1, $2, $3, $4, $5, $6, 0, $7, $8, $9, $10, $11, $12, $13, $14, $15, NOW())
RETURNING id`,
    [
      u.id,
      dataOu(b.data, hoje()),
      cliente,
      descricao,
      str(b.peca) || null,
      custoPeca,
      valorPeca,
      num(b.valor_servico),
      num(b.outros_custos),
      b.pago === true,
      str(b.observacao) || null,
      str(b.equipamento) || null,
      etapaValida(str(b.status)) ?? "entregue",
      str(b.telefone).replace(/[^\d+() -]/g, "").slice(0, 25) || null,
      doc.ok,
    ],
  );
  return json({ id: novo.id }, 201);
}
