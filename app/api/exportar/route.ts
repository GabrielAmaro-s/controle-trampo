import { sql, SELECT_SERVICO, type Servico } from "@/lib/db";
import { usuarioAtual } from "@/lib/auth";
import { usaProfissional } from "@/lib/jwt";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const u = await usuarioAtual();
  if (!u || !usaProfissional(u.modulos)) return new Response("Não autorizado", { status: 401 });
  const sp = new URL(req.url).searchParams;
  const filtros: string[] = [];
  const params: unknown[] = [u.id];
  const q = sp.get("q")?.trim();
  if (q) {
    params.push(`%${q}%`);
    filtros.push(`(cliente ILIKE $${params.length} OR descricao ILIKE $${params.length} OR peca ILIKE $${params.length})`);
  }
  if (sp.get("status") === "pendente") filtros.push("NOT pago");
  if (sp.get("status") === "pago") filtros.push("pago");
  if (sp.get("status") === "prejuizo") filtros.push("valor_peca + valor_servico - custo_peca - outros_custos < 0");
  for (const [k, op] of [["de", ">="], ["ate", "<="]] as const) {
    const v = sp.get(k);
    if (v && /^\d{4}-\d{2}-\d{2}$/.test(v)) { params.push(v); filtros.push(`data ${op} $${params.length}`); }
  }
  const where = filtros.map((f) => `\n  AND ${f}`).join("");
  const linhas = await sql<Servico>(`${SELECT_SERVICO}${where}\nORDER BY data, id`, params);

  const n = (v: number) => v.toFixed(2).replace(".", ",");
  const esc = (v: string | null) => `"${(v ?? "").replace(/"/g, '""')}"`;
  const cab = ["Data", "Cliente", "Serviço", "Peça", "Custo peça", "Acréscimo %", "Valor peça", "Mão de obra", "Outros gastos", "Total cobrado", "Lucro", "Pago", "Observação"];
  const corpo = linhas.map((s) =>
    [
      s.data.split("-").reverse().join("/"), esc(s.cliente), esc(s.descricao), esc(s.peca),
      n(s.custo_peca), n(s.acrescimo_pct), n(s.valor_peca), n(s.valor_servico), n(s.outros_custos),
      n(s.total), n(s.lucro), s.pago ? "Sim" : "Não", esc(s.observacao),
    ].join(";"),
  );
  const csv = "﻿" + [cab.join(";"), ...corpo].join("\r\n");
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="servicos.csv"`,
    },
  });
}
