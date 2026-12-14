import Link from "next/link";
import Shell from "@/components/Shell";
import Grafico from "@/components/Grafico";
import Variacao from "@/components/Variacao";
import BotaoImprimir from "@/components/BotaoImprimir";
import { totais, serie, topClientes, topServicos, resolverPeriodo, periodoAnterior } from "@/lib/relatorio";
import { moeda, porcento, dataBR } from "@/lib/format";
import { despesasEmpresa } from "@/lib/gastos";

export const dynamic = "force-dynamic";

const ATALHOS = [
  ["semana", "Esta semana"],
  ["semana-passada", "Semana passada"],
  ["mes", "Este mês"],
  ["mes-passado", "Mês passado"],
  ["90d", "90 dias"],
  ["ano", "Este ano"],
  ["tudo", "Tudo"],
] as const;

import { exigirUsuario } from "@/lib/auth";

export default async function Relatorios({ searchParams }: { searchParams: Promise<{ periodo?: string; de?: string; ate?: string }> }) {
  const u = await exigirUsuario("profissional");
  const p = resolverPeriodo(await searchParams);
  const ant = periodoAnterior(p);
  const [desp, despAnt, t, ta, s, clientes, servicos] = await Promise.all([
    despesasEmpresa(u.id, p.de, p.ate),
    despesasEmpresa(u.id, ant.de, ant.ate),
    totais(u.id, p.de, p.ate),
    totais(u.id, ant.de, ant.ate),
    serie(u.id, p.de, p.ate),
    topClientes(u.id, p.de, p.ate),
    topServicos(u.id, p.de, p.ate),
  ]);

  const ganhoPecas = t.pecas_venda - t.pecas_custo;
  const real = t.lucro - desp;
  const realAnt = ta.lucro - despAnt;
  const margem = t.faturamento ? (real / t.faturamento) * 100 : 0;
  const margemPecas = t.pecas_custo ? (ganhoPecas / t.pecas_custo) * 100 : 0;
  const pctMaoObra = t.lucro > 0 ? (t.mao_obra / (t.mao_obra + Math.max(ganhoPecas, 0))) * 100 : 0;
  const comparar = p.chave !== "tudo";

  const dicas: React.ReactNode[] = [];
  if (t.qtd) {
    if (t.prejuizos)
      dicas.push(
        <>
          {t.prejuizos} serviço{t.prejuizos > 1 ? "s deram" : " deu"} prejuízo no período.{" "}
          <Link className="sublinhado" href={`/servicos?status=prejuizo&de=${p.de}&ate=${p.ate}`}>Ver quais</Link> e revisar o preço.
        </>,
      );
    if (t.a_receber)
      dicas.push(
        <>
          Tem {moeda(t.a_receber)} a receber de {t.qtd_a_receber} serviço{t.qtd_a_receber > 1 ? "s" : ""}.{" "}
          <Link className="sublinhado" href={`/servicos?status=pendente&de=${p.de}&ate=${p.ate}`}>Ver quem deve</Link>
        </>,
      );
    if (t.pecas_custo > 0) dicas.push(`Nas peças você gastou ${moeda(t.pecas_custo)} e cobrou ${moeda(t.pecas_venda)}, um acréscimo médio de ${porcento(margemPecas)}.`);
    if (t.lucro > 0) dicas.push(`${porcento(pctMaoObra)} do seu ganho veio da mão de obra e ${porcento(100 - pctMaoObra)} da revenda de peças.`);
    if (servicos[0]) dicas.push(`O serviço que mais deu lucro foi "${servicos[0].descricao}" (${moeda(servicos[0].lucro)} em ${servicos[0].qtd}x).`);
    if (desp > 0)
      dicas.push(`Suprimentos da empresa somaram ${moeda(desp)}, ${porcento(t.lucro > 0 ? (desp / t.lucro) * 100 : 0)} do lucro dos serviços.`);
    if (t.outros > 0) dicas.push(`Outros gastos (deslocamento, material) somaram ${moeda(t.outros)}, ${porcento((t.outros / t.faturamento) * 100)} do faturamento.`);
  }

  return (
    <Shell ativo="relatorios">
      <div className="cabecalho">
        <div>
          <h1>Relatório: {p.titulo}</h1>
          <p className="muted">{dataBR(p.de)} a {dataBR(p.ate)}</p>
        </div>
        <div className="acoes nao-imprimir">
          <a className="btn" href={`/api/exportar?de=${p.de}&ate=${p.ate}`}>Exportar CSV</a>
          <BotaoImprimir />
        </div>
      </div>

      <div className="chips nao-imprimir">
        {ATALHOS.map(([k, r]) => (
          <Link key={k} href={`/relatorios?periodo=${k}`} className={`chip ${p.chave === k ? "ativo" : ""}`}>{r}</Link>
        ))}
        <form className="intervalo">
          <input type="date" name="de" defaultValue={p.de} aria-label="De" />
          <span>até</span>
          <input type="date" name="ate" defaultValue={p.ate} aria-label="Até" />
          <button className="btn pequeno">Ver</button>
        </form>
      </div>

      <section className="cards">
        <div className="kpi">
          <span>Faturamento</span>
          <strong>{moeda(t.faturamento)}</strong>
          {comparar && <Variacao atual={t.faturamento} anterior={ta.faturamento} />}
        </div>
        <div className="kpi destaque">
          <span>Lucro real</span>
          <strong className={real < 0 ? "neg" : ""}>{moeda(real)}</strong>
          {comparar && <Variacao atual={real} anterior={realAnt} />}
        </div>
        <div className="kpi">
          <span>Margem real</span>
          <strong>{porcento(margem)}</strong>
          <span className="var neutro">do que entrou, ficou com você</span>
        </div>
        <div className="kpi">
          <span>Serviços</span>
          <strong>{t.qtd}</strong>
          <span className="var neutro">ticket médio {moeda(t.qtd ? t.faturamento / t.qtd : 0)}</span>
        </div>
      </section>

      <section className="card">
        <h2>Evolução por {s.unidade} <small className="muted pequeno-txt">(lucro dos serviços, antes dos suprimentos)</small></h2>
        {t.qtd ? <Grafico pontos={s.pontos} /> : <p className="vazio">Nenhum serviço nesse período.</p>}
      </section>

      <div className="duas-colunas">
        <section className="card">
          <h2>De onde vem e para onde vai</h2>
          <table className="tabela simples">
            <tbody>
              <tr><td>Mão de obra</td><td className="num">{moeda(t.mao_obra)}</td></tr>
              <tr><td>Peças vendidas</td><td className="num">{moeda(t.pecas_venda)}</td></tr>
              <tr className="sub"><td>Total que entrou</td><td className="num">{moeda(t.faturamento)}</td></tr>
              <tr><td>Custo das peças</td><td className="num neg">− {moeda(t.pecas_custo)}</td></tr>
              <tr><td>Outros gastos</td><td className="num neg">− {moeda(t.outros)}</td></tr>
              <tr className="sub"><td>Lucro dos serviços</td><td className={`num ${t.lucro < 0 ? "neg" : "pos"}`}>{moeda(t.lucro)}</td></tr>
              <tr><td><a className="sublinhado" href={`/suprimentos?mes=${p.ate.slice(0, 7)}`}>Suprimentos da empresa</a></td><td className="num neg">− {moeda(desp)}</td></tr>
              <tr className="sub"><td>Lucro real</td><td className={`num ${real < 0 ? "neg" : "pos"}`}>{moeda(real)}</td></tr>
              <tr><td className="muted">Ganho só nas peças</td><td className="num muted">{moeda(ganhoPecas)}</td></tr>
              <tr><td className="muted">Ainda a receber</td><td className="num muted">{moeda(t.a_receber)}</td></tr>
            </tbody>
          </table>
        </section>

        <section className="card">
          <h2>O que dá para melhorar</h2>
          {dicas.length ? <ul className="dicas">{dicas.map((d, i) => <li key={i}>{d}</li>)}</ul> : <p className="vazio">Ainda não há dados nesse período.</p>}
        </section>
      </div>

      <div className="duas-colunas">
        <section className="card">
          <h2>Serviços que mais dão lucro</h2>
          <table className="tabela simples">
            <thead><tr><th>Serviço</th><th className="num">Qtd</th><th className="num">Média</th><th className="num">Lucro</th></tr></thead>
            <tbody>
              {servicos.map((x) => (
                <tr key={x.descricao}>
                  <td>{x.descricao}</td>
                  <td className="num">{x.qtd}</td>
                  <td className="num">{moeda(x.ticket)}</td>
                  <td className={`num ${x.lucro < 0 ? "neg" : "pos"}`}>{moeda(x.lucro)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
        <section className="card">
          <h2>Melhores clientes</h2>
          <table className="tabela simples">
            <thead><tr><th>Cliente</th><th className="num">Qtd</th><th className="num">Faturou</th><th className="num">Lucro</th></tr></thead>
            <tbody>
              {clientes.map((c) => (
                <tr key={c.cliente}>
                  <td><Link href={`/servicos?q=${encodeURIComponent(c.cliente)}`}>{c.cliente}</Link></td>
                  <td className="num">{c.qtd}</td>
                  <td className="num">{moeda(c.faturamento)}</td>
                  <td className={`num ${c.lucro < 0 ? "neg" : "pos"}`}>{moeda(c.lucro)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </div>
    </Shell>
  );
}
