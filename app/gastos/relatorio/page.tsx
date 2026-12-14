import { exigirUsuario } from "@/lib/auth";
import Link from "next/link";
import Shell from "@/components/Shell";
import SubNav from "@/components/gastos/SubNav";
import BotaoImprimir from "@/components/BotaoImprimir";
import { lancamentos, limitesMes, mesValido, listarCartoes, historico, type Lancamento } from "@/lib/gastos";
import { somaMes, mesLongo, mesCurto, nomeForma, datasFatura } from "@/lib/fatura";
import { moeda, dataBR, hoje } from "@/lib/format";
import { entradas, dadosReserva } from "@/lib/financas";
import { calcular } from "@/lib/reserva";

export const dynamic = "force-dynamic";

function agrupa(lista: Lancamento[], chave: (l: Lancamento) => string) {
  const m = new Map<string, number>();
  for (const l of lista) m.set(chave(l), (m.get(chave(l)) ?? 0) + l.valor);
  return m;
}

function Dif({ atual, anterior }: { atual: number; anterior: number }) {
  const d = atual - anterior;
  if (!anterior && !atual) return <td className="num muted">-</td>;
  return (
    <td className={`num ${d > 0 ? "neg" : d < 0 ? "pos" : "muted"}`}>
      {d > 0 ? "+" : d < 0 ? "−" : ""}{moeda(Math.abs(d))}
      {anterior ? <small> ({d >= 0 ? "+" : "−"}{Math.abs(Math.round((d / anterior) * 100))}%)</small> : null}
    </td>
  );
}

export default async function RelatorioGastos({ searchParams }: { searchParams: Promise<{ mes?: string }> }) {
  const u = await exigirUsuario("pessoal");
  const mes = mesValido((await searchParams).mes);
  const ant = somaMes(mes, -1);
  const lm = limitesMes(mes);
  const la = limitesMes(ant);
  const [atual, anterior, cartoes, hist, entA, entB, res] = await Promise.all([
    lancamentos(u.id, { de: lm.de, ate: lm.ate, origem: "pessoal" }),
    lancamentos(u.id, { de: la.de, ate: la.ate, origem: "pessoal" }),
    listarCartoes(u.id),
    historico(u.id, mes, 6),
    entradas(u.id, lm.de, lm.ate),
    entradas(u.id, la.de, la.ate),
    dadosReserva(u.id),
  ]);
  const totEA = entA.reduce((a, e) => a + e.valor, 0);
  const totEB = entB.reduce((a, e) => a + e.valor, 0);
  const fimRes = hoje() < lm.ate ? hoje() : lm.ate;
  const calcRes = calcular(res.movimentos.filter((m) => m.data <= fimRes), res.taxas, res.pct, fimRes, res.isento);
  const rendeuMes = calcRes.rendimentoPorMes.get(mes) ?? 0;
  const tipoA = new Map<string, number>();
  const tipoB = new Map<string, number>();
  for (const e of entA) tipoA.set(e.categoria, (tipoA.get(e.categoria) ?? 0) + e.valor);
  for (const e of entB) tipoB.set(e.categoria, (tipoB.get(e.categoria) ?? 0) + e.valor);
  const tipos = [...new Set([...tipoA.keys(), ...tipoB.keys()])].sort((x, y) => (tipoA.get(y) ?? 0) - (tipoA.get(x) ?? 0));
  const faturasMes = await Promise.all(cartoes.map(async (c) => ({ c, itens: await lancamentos(u.id, { competencia: mes, cartaoId: c.id }) })));

  const emAndamento = hoje().slice(0, 7) === mes;
  const tA = atual.reduce((a, l) => a + l.valor, 0);
  const tB = anterior.reduce((a, l) => a + l.valor, 0);
  const catA = agrupa(atual, (l) => l.categoria);
  const catB = agrupa(anterior, (l) => l.categoria);
  const cats = [...new Set([...catA.keys(), ...catB.keys()])].sort((x, y) => (catA.get(y) ?? 0) - (catA.get(x) ?? 0));
  const formaA = agrupa(atual, (l) => l.forma_pagamento);
  const formaB = agrupa(anterior, (l) => l.forma_pagamento);
  const formas = [...new Set([...formaA.keys(), ...formaB.keys()])].sort((x, y) => (formaA.get(y) ?? 0) - (formaA.get(x) ?? 0));
  const maiores = [...atual].sort((a, b) => b.valor - a.valor).slice(0, 10);
  const parcelasFuturas = atual.filter((l) => l.parcelas > 1 && l.parcela < l.parcelas);
  const media6 = hist.slice(0, -1).filter((h) => h.total > 0);
  const media = media6.length ? media6.reduce((a, h) => a + h.total, 0) / media6.length : 0;

  const subiu = cats
    .map((c) => ({ c, d: (catA.get(c) ?? 0) - (catB.get(c) ?? 0) }))
    .filter((x) => x.d > 0)
    .sort((a, b) => b.d - a.d)
    .slice(0, 3);
  const caiu = cats
    .map((c) => ({ c, d: (catA.get(c) ?? 0) - (catB.get(c) ?? 0) }))
    .filter((x) => x.d < 0)
    .sort((a, b) => a.d - b.d)
    .slice(0, 3);

  return (
    <Shell ativo="gastos">
      <SubNav ativo="relatorio" mes={mes} />
      <div className="cabecalho">
        <div>
          <h1>Relatório de gastos: {mesLongo(mes)}</h1>
          <p className="muted">
            Comparado com {mesLongo(ant)}
            {emAndamento && ` · mês em andamento, os números ainda vão mudar até o dia ${limitesMes(mes).dias}`}
          </p>
        </div>
        <div className="acoes nao-imprimir">
          <Link className="btn pequeno" href={`/gastos/relatorio?mes=${ant}`}>← {mesCurto(ant)}</Link>
          <Link className="btn pequeno" href={`/gastos/relatorio?mes=${somaMes(mes, 1)}`}>{mesCurto(somaMes(mes, 1))} →</Link>
          <BotaoImprimir />
        </div>
      </div>

      <section className="cards">
        <div className="kpi destaque">
          <span>Total gasto</span>
          <strong>{moeda(tA)}</strong>
          <span className={`var ${tA <= tB ? "sobe" : "desce"}`}>
            {tB ? `${tA >= tB ? "▲" : "▼"} ${Math.abs(Math.round(((tA - tB) / tB) * 100))}% vs. ${mesCurto(ant)} (${moeda(tB)})` : "sem base anterior"}
          </span>
        </div>
        <div className="kpi">
          <span>Entradas</span>
          <strong className="pos">{moeda(totEA)}</strong>
          <span className="var neutro">{mesCurto(ant)}: {moeda(totEB)}</span>
        </div>
        <div className="kpi">
          <span>Sobrou (entradas − gastos)</span>
          <strong className={totEA - tA < 0 ? "neg" : "pos"}>{moeda(totEA - tA)}</strong>
          <span className="var neutro">{mesCurto(ant)}: {moeda(totEB - tB)}</span>
        </div>
        <div className="kpi">
          <span>Média dos meses anteriores</span>
          <strong>{moeda(media)}</strong>
          <span className="var neutro">{media ? (tA > media ? `${moeda(tA - media)} acima da média` : `${moeda(media - tA)} abaixo da média`) : "poucos dados"}</span>
        </div>
      </section>

      {(subiu.length > 0 || caiu.length > 0) && (
        <section className="card">
          <h2>O que mudou</h2>
          <ul className="dicas">
            {subiu.map((x) => <li key={x.c}>{emAndamento ? "Já gastou" : "Gastou"} <b className="neg">{moeda(x.d)} a mais</b> em {x.c} ({moeda(catA.get(x.c) ?? 0)} contra {moeda(catB.get(x.c) ?? 0)}).</li>)}
            {caiu.map((x) => <li key={x.c}>{emAndamento ? "Por enquanto, gastou" : "Economizou"} <b className="pos">{moeda(-x.d)}{emAndamento ? " a menos" : ""}</b> em {x.c} ({moeda(catA.get(x.c) ?? 0)} contra {moeda(catB.get(x.c) ?? 0)}).</li>)}
            {parcelasFuturas.length > 0 && (
              <li>
                {parcelasFuturas.length} compra{parcelasFuturas.length > 1 ? "s parceladas continuam" : " parcelada continua"} nos próximos meses, somando{" "}
                {moeda(parcelasFuturas.reduce((a, l) => a + l.valor_total - l.valor * l.parcela, 0))} ainda a pagar.
              </li>
            )}
          </ul>
        </section>
      )}

      <div className="duas-colunas">
        <section className="card">
          <h2>Por categoria</h2>
          <div className="rolagem-x"><table className="tabela simples">
            <thead><tr><th>Categoria</th><th className="num">{mesCurto(mes)}</th><th className="num">{mesCurto(ant)}</th><th className="num">Diferença</th></tr></thead>
            <tbody>
              {cats.map((c) => (
                <tr key={c}>
                  <td>{c}</td>
                  <td className="num">{moeda(catA.get(c) ?? 0)}</td>
                  <td className="num muted">{moeda(catB.get(c) ?? 0)}</td>
                  <Dif atual={catA.get(c) ?? 0} anterior={catB.get(c) ?? 0} />
                </tr>
              ))}
              <tr className="sub"><td>Total</td><td className="num">{moeda(tA)}</td><td className="num">{moeda(tB)}</td><Dif atual={tA} anterior={tB} /></tr>
            </tbody>
          </table></div>
        </section>
        <section className="card">
          <h2>Por forma de pagamento</h2>
          <div className="rolagem-x"><table className="tabela simples">
            <thead><tr><th>Forma</th><th className="num">{mesCurto(mes)}</th><th className="num">{mesCurto(ant)}</th><th className="num">Diferença</th></tr></thead>
            <tbody>
              {formas.map((f) => (
                <tr key={f}>
                  <td>{nomeForma(f)}</td>
                  <td className="num">{moeda(formaA.get(f) ?? 0)}</td>
                  <td className="num muted">{moeda(formaB.get(f) ?? 0)}</td>
                  <Dif atual={formaA.get(f) ?? 0} anterior={formaB.get(f) ?? 0} />
                </tr>
              ))}
            </tbody>
          </table></div>

          <h2 className="mt">Faturas que vencem em {mesLongo(mes)}</h2>
          {faturasMes.filter((f) => f.itens.length).length === 0 ? (
            <p className="muted">Nenhuma fatura com lançamentos neste mês.</p>
          ) : (
            <div className="rolagem-x"><table className="tabela simples">
              <tbody>
                {faturasMes.filter((f) => f.itens.length).map(({ c, itens }) => (
                  <tr key={c.id}>
                    <td><Link href={`/gastos/cartoes/${c.id}?fatura=${mes}`}>{c.nome}</Link> <small className="muted">vence {dataBR(datasFatura(mes, c.dia_fechamento, c.dia_vencimento).vencimento)}</small></td>
                    <td className="num">{moeda(itens.reduce((a, l) => a + l.valor, 0))}</td>
                  </tr>
                ))}
              </tbody>
            </table></div>
          )}
        </section>
      </div>

      <div className="duas-colunas">
        <section className="card">
          <h2>Entradas por tipo</h2>
          {tipos.length === 0 ? (
            <p className="muted">Nenhuma entrada registrada. <Link href="/gastos/entradas" className="sublinhado">Lançar entradas</Link></p>
          ) : (
            <div className="rolagem-x"><table className="tabela simples">
              <thead><tr><th>Tipo</th><th className="num">{mesCurto(mes)}</th><th className="num">{mesCurto(ant)}</th></tr></thead>
              <tbody>
                {tipos.map((t) => (
                  <tr key={t}><td>{t}</td><td className="num pos">{moeda(tipoA.get(t) ?? 0)}</td><td className="num muted">{moeda(tipoB.get(t) ?? 0)}</td></tr>
                ))}
                <tr className="sub"><td>Total</td><td className="num">{moeda(totEA)}</td><td className="num">{moeda(totEB)}</td></tr>
              </tbody>
            </table></div>
          )}
        </section>
        <section className="card">
          <h2>Reserva de emergência</h2>
          {res.movimentos.length === 0 ? (
            <p className="muted">Sem reserva registrada. <Link href="/gastos/reserva" className="sublinhado">Começar</Link></p>
          ) : (
            <div className="rolagem-x"><table className="tabela simples">
              <tbody>
                <tr><td>Saldo estimado em {dataBR(fimRes)}</td><td className="num">{moeda(calcRes.saldoBruto)}</td></tr>
                <tr><td>Rendeu no mês (bruto)</td><td className="num pos">{moeda(rendeuMes)}</td></tr>
                <tr><td>Guardado no mês</td><td className="num">{moeda(res.movimentos.filter((m) => m.data.slice(0, 7) === mes).reduce((a, m) => a + (m.tipo === "aporte" ? m.valor : -m.valor), 0))}</td></tr>
              </tbody>
            </table></div>
          )}
        </section>
      </div>

      <section className="card">
        <h2>Maiores gastos do mês</h2>
        <div className="rolagem-x"><table className="tabela simples">
          <thead><tr><th>Data</th><th>Descrição</th><th>Categoria</th><th>Pagamento</th><th className="num">Valor</th></tr></thead>
          <tbody>
            {maiores.map((l) => (
              <tr key={`${l.id}-${l.parcela}`}>
                <td>{dataBR(l.data_ref)}</td>
                <td><Link href={`/gastos/${l.id}`}>{l.descricao}</Link>{l.parcelas > 1 && <small className="muted"> ({l.parcela}/{l.parcelas})</small>}</td>
                <td>{l.categoria}</td>
                <td>{l.forma_pagamento === "credito" && l.cartao ? `Crédito ${l.cartao}` : nomeForma(l.forma_pagamento)}</td>
                <td className="num">{moeda(l.valor)}</td>
              </tr>
            ))}
          </tbody>
        </table></div>
      </section>
    </Shell>
  );
}
