import Link from "next/link";
import Shell from "@/components/Shell";
import TabelaServicos from "@/components/TabelaServicos";
import Grafico from "@/components/Grafico";
import Variacao from "@/components/Variacao";
import { exigirUsuario } from "@/lib/auth";
import { sql, SELECT_SERVICO, type Servico } from "@/lib/db";
import { totais, serie, resolverPeriodo, periodoAnterior } from "@/lib/relatorio";
import { moeda, porcento } from "@/lib/format";
import { despesasEmpresa } from "@/lib/gastos";
import { ETAPAS } from "@/lib/status";

export const dynamic = "force-dynamic";

export default async function Inicio() {
  const u = await exigirUsuario("profissional");
  const mes = resolverPeriodo({ periodo: "mes" });
  const semana = resolverPeriodo({ periodo: "semana" });
  const ant = periodoAnterior(mes);

  const [dm, da, tm, ta, ts, s, ultimos, pendentes, bancada] = await Promise.all([
    despesasEmpresa(u.id, mes.de, mes.ate),
    despesasEmpresa(u.id, ant.de, ant.ate),
    totais(u.id, mes.de, mes.ate),
    totais(u.id, ant.de, ant.ate),
    totais(u.id, semana.de, semana.ate),
    serie(u.id, mes.de, mes.ate),
    sql<Servico>(`${SELECT_SERVICO}\nORDER BY data DESC, id DESC\nLIMIT 8`, [u.id]),
    sql<Servico>(`${SELECT_SERVICO}\n  AND NOT pago\nORDER BY data`, [u.id]),
    sql<{ status: string; qtd: number }>(
      `SELECT status,
       COUNT(*)::int AS qtd
FROM servicos
WHERE usuario_id = $1
  AND status <> 'entregue'
GROUP BY status`,
      [u.id],
    ),
  ]);
  const naBancada = ETAPAS.filter((e) => e.id !== "entregue").map((e) => ({ ...e, qtd: bancada.find((b) => b.status === e.id)?.qtd ?? 0 }));
  const totalBancada = naBancada.reduce((a, e) => a + e.qtd, 0);
  const real = tm.lucro - dm;
  const realAnt = ta.lucro - da;
  const margem = tm.faturamento ? (real / tm.faturamento) * 100 : 0;
  const aReceberTotal = pendentes.reduce((a, p) => a + p.total, 0);

  return (
    <Shell ativo="inicio">
      <div className="cabecalho">
        <div>
          <h1>Resumo de {mes.titulo}</h1>
          <p className="muted">Esta semana: {ts.qtd} serviço{ts.qtd === 1 ? "" : "s"}, {moeda(ts.faturamento)} faturados, {moeda(ts.lucro)} de lucro.</p>
        </div>
        <Link href="/servicos/novo" className="btn primario">+ Novo serviço</Link>
      </div>

      {totalBancada > 0 && (
        <section className="card bancada">
          <div className="card-topo">
            <h2>Na bancada</h2>
            <Link href="/servicos?etapa=abertos" className="muted">Ver todos →</Link>
          </div>
          <div className="bancada-etapas">
            {naBancada.map((e) => (
              <Link key={e.id} href={`/servicos?etapa=${e.id}`} className={`bancada-item etapa-${e.id} ${e.qtd ? "" : "vazio"}`}>
                <strong>{e.qtd}</strong>
                <span>{e.nome}</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      <section className="cards">
        <div className="kpi">
          <span>Faturamento</span>
          <strong>{moeda(tm.faturamento)}</strong>
          <Variacao atual={tm.faturamento} anterior={ta.faturamento} />
        </div>
        <div className="kpi destaque">
          <span>Lucro real</span>
          <strong className={real < 0 ? "neg" : ""}>{moeda(real)}</strong>
          <Variacao atual={real} anterior={realAnt} />
        </div>
        <div className="kpi">
          <span>Custos (peças, gastos e suprimentos)</span>
          <strong>{moeda(tm.pecas_custo + tm.outros + dm)}</strong>
          <span className="var neutro">
            <Link href="/suprimentos" className="sublinhado">suprimentos {moeda(dm)}</Link> · margem {porcento(margem)}
          </span>
        </div>
        <div className="kpi">
          <span>Serviços</span>
          <strong>{tm.qtd}</strong>
          <span className="var neutro">ticket médio {moeda(tm.qtd ? tm.faturamento / tm.qtd : 0)}</span>
        </div>
      </section>

      {pendentes.length > 0 && (
        <section className="card alerta">
          <h2>A receber: {moeda(aReceberTotal)}</h2>
          <p className="muted">
            {pendentes.length} serviço{pendentes.length === 1 ? "" : "s"} ainda não pago{pendentes.length === 1 ? "" : "s"}:{" "}
            {pendentes.slice(0, 6).map((p, i) => (
              <span key={p.id}>
                {i > 0 && ", "}
                <Link href={`/servicos/${p.id}`}>{p.cliente} ({moeda(p.total)})</Link>
              </span>
            ))}
            {pendentes.length > 6 && "..."}
          </p>
        </section>
      )}

      <section className="card">
        <div className="card-topo">
          <h2>Dia a dia no mês</h2>
          <Link href="/relatorios" className="muted">Ver relatórios →</Link>
        </div>
        <Grafico pontos={s.pontos} />
      </section>

      <section className="card">
        <div className="card-topo">
          <h2>Últimos serviços</h2>
          <Link href="/servicos" className="muted">Ver todos →</Link>
        </div>
        <TabelaServicos servicos={ultimos} />
      </section>
    </Shell>
  );
}
