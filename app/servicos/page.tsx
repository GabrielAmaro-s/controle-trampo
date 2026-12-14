import Link from "next/link";
import Shell from "@/components/Shell";
import TabelaServicos from "@/components/TabelaServicos";
import { exigirUsuario } from "@/lib/auth";
import { sql, SELECT_SERVICO, type Servico } from "@/lib/db";
import { moeda } from "@/lib/format";
import { ETAPAS, etapaValida } from "@/lib/status";

export const dynamic = "force-dynamic";

type SP = Promise<{ q?: string; status?: string; etapa?: string; de?: string; ate?: string; ok?: string }>;

export default async function Servicos({ searchParams }: { searchParams: SP }) {
  const u = await exigirUsuario("profissional");
  const sp = await searchParams;
  const filtros: string[] = [];
  const params: unknown[] = [u.id];
  if (sp.q?.trim()) {
    params.push(`%${sp.q.trim()}%`);
    filtros.push(`(cliente ILIKE $${params.length} OR descricao ILIKE $${params.length} OR peca ILIKE $${params.length})`);
  }
  if (sp.status === "pendente") filtros.push("NOT pago");
  if (sp.status === "pago") filtros.push("pago");
  if (sp.status === "prejuizo") filtros.push("valor_peca + valor_servico - custo_peca - outros_custos < 0");
  if (sp.etapa === "abertos") filtros.push("status <> 'entregue'");
  else if (etapaValida(sp.etapa)) { params.push(sp.etapa); filtros.push(`status = $${params.length}`); }
  if (sp.de) { params.push(sp.de); filtros.push(`data >= $${params.length}`); }
  if (sp.ate) { params.push(sp.ate); filtros.push(`data <= $${params.length}`); }

  const where = filtros.map((f) => `\n  AND ${f}`).join("");
  const servicos = await sql<Servico>(`${SELECT_SERVICO}${where}\nORDER BY data DESC, id DESC\nLIMIT 500`, params);
  const soma = servicos.reduce((a, s) => ({ total: a.total + s.total, lucro: a.lucro + s.lucro }), { total: 0, lucro: 0 });
  const qs = new URLSearchParams(Object.entries(sp).filter(([k, v]) => v && k !== "ok") as [string, string][]).toString();

  return (
    <Shell ativo="servicos">
      {sp.ok && <p className="sucesso">Serviço salvo.</p>}
      <div className="cabecalho">
        <h1>Serviços</h1>
        <Link href="/servicos/novo" className="btn primario">+ Novo serviço</Link>
      </div>

      <form className="card filtros">
        <input name="q" defaultValue={sp.q} placeholder="Buscar cliente, serviço ou peça" />
        <select name="status" defaultValue={sp.status ?? ""}>
          <option value="">Todos</option>
          <option value="pago">Pagos</option>
          <option value="pendente">A receber</option>
          <option value="prejuizo">Com prejuízo</option>
        </select>
        <select name="etapa" defaultValue={sp.etapa ?? ""} aria-label="Situação">
          <option value="">Qualquer situação</option>
          <option value="abertos">Na bancada (não entregues)</option>
          {ETAPAS.map((e) => (
            <option key={e.id} value={e.id}>{e.nome}</option>
          ))}
        </select>
        <input type="date" name="de" defaultValue={sp.de} aria-label="De" />
        <input type="date" name="ate" defaultValue={sp.ate} aria-label="Até" />
        <button className="btn">Filtrar</button>
        {qs && <Link href="/servicos" className="muted">Limpar</Link>}
      </form>

      <section className="card">
        <div className="card-topo">
          <p className="muted">
            {servicos.length} serviço{servicos.length === 1 ? "" : "s"} · cobrado {moeda(soma.total)} · lucro <b>{moeda(soma.lucro)}</b>
          </p>
          <a href={`/api/exportar${qs ? `?${qs}` : ""}`} className="muted">Exportar planilha (CSV)</a>
        </div>
        <TabelaServicos servicos={servicos} />
      </section>
    </Shell>
  );
}
