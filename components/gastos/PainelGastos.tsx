"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import type { Lancamento } from "@/lib/gastos";
import { nomeForma, mesCurto, mesLongo, somaMes } from "@/lib/fatura";

const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const brl0 = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
const pct = (v: number) => `${v >= 0 ? "+" : "−"}${Math.abs(v).toLocaleString("pt-BR", { maximumFractionDigits: 0 })}%`;
const dataBR = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;

export type CartaoPainel = { id: number; nome: string; comp_atual: string; fatura_atual: number; vencimento_atual: string; limite: number | null; em_aberto: number };

type Props = {
  mes: string;
  hoje: string;
  atual: Lancamento[];
  anterior: Lancamento[];
  historico: { mes: string; total: number }[];
  cartoes: CartaoPainel[];
  /** só empresa: lucro real dos serviços */
  lucroServicos?: number;
  diasMes: number;
  diasMesAnterior: number;
  modo?: "pessoal" | "empresa";
  /** só empresa: lucro dos serviços antes dos suprimentos */
  lucroBruto?: number;
  /** só pessoal */
  entradas?: { atual: number; anterior: number };
  reserva?: { saldo: number; rendeuMes: number; guardouMes: number; existe: boolean };
};

function somaPor<T extends string>(lista: Lancamento[], chave: (l: Lancamento) => T) {
  const m = new Map<T, number>();
  for (const l of lista) m.set(chave(l), (m.get(chave(l)) ?? 0) + l.valor);
  return m;
}

function Delta({ atual, anterior, menorMelhor = true }: { atual: number; anterior: number; menorMelhor?: boolean }) {
  if (!anterior) return <span className="var neutro">sem base no mês anterior</span>;
  const v = ((atual - anterior) / anterior) * 100;
  const bom = menorMelhor ? v <= 0 : v >= 0;
  return (
    <span className={`var ${bom ? "sobe" : "desce"}`}>
      {v >= 0 ? "▲" : "▼"} {pct(v).slice(1)} vs. mês anterior
    </span>
  );
}

export default function PainelGastos(p: Props) {
  const router = useRouter();
  const empresa = p.modo === "empresa";
  const base = empresa ? "/suprimentos" : "/gastos";
  const [categoria, setCategoria] = useState<string | null>(null);
  const [busca, setBusca] = useState("");

  const filtra = (l: Lancamento[]) => (categoria ? l.filter((x) => x.categoria === categoria) : l);
  const atual = filtra(p.atual);
  const anterior = filtra(p.anterior);

  const totalAtual = atual.reduce((a, l) => a + l.valor, 0);
  const totalAnterior = anterior.reduce((a, l) => a + l.valor, 0);
  const totalGeral = p.atual.reduce((a, l) => a + l.valor, 0);
  const mesCorrente = p.hoje.slice(0, 7) === p.mes;
  const diaHoje = Number(p.hoje.slice(8, 10));
  const diasDecorridos = mesCorrente ? diaHoje : p.diasMes;

  // anterior até o mesmo dia (comparação justa quando o mês está em andamento)
  const anteriorMesmoDia = anterior.filter((l) => Number(l.data_ref.slice(8, 10)) <= diasDecorridos).reduce((a, l) => a + l.valor, 0);

  const categorias = useMemo(() => {
    const a = somaPor(p.atual, (l) => l.categoria);
    const b = somaPor(p.anterior, (l) => l.categoria);
    const bMesmoDia = somaPor(
      p.anterior.filter((l) => Number(l.data_ref.slice(8, 10)) <= diasDecorridos),
      (l) => l.categoria,
    );
    const nomes = new Set([...a.keys(), ...b.keys()]);
    return [...nomes]
      .map((n) => ({ nome: n, atual: a.get(n) ?? 0, anterior: b.get(n) ?? 0, base: (mesCorrente ? bMesmoDia.get(n) : b.get(n)) ?? 0 }))
      .sort((x, y) => y.atual - x.atual || y.anterior - x.anterior);
  }, [p.atual, p.anterior, diasDecorridos, mesCorrente]);
  const maxCat = Math.max(1, ...categorias.map((c) => Math.max(c.atual, c.anterior)));

  const formas = useMemo(() => {
    const a = somaPor(atual, (l) => l.forma_pagamento === "credito" && l.cartao ? `credito:${l.cartao}` : l.forma_pagamento);
    return [...a.entries()]
      .map(([k, v]) => ({ nome: k.startsWith("credito:") ? `Crédito · ${k.slice(8)}` : nomeForma(k), valor: v }))
      .sort((x, y) => y.valor - x.valor);
  }, [atual]);
  const maxForma = Math.max(1, ...formas.map((f) => f.valor));

  const lista = atual.filter((l) => !busca || `${l.descricao} ${l.categoria} ${l.cartao ?? ""}`.toLowerCase().includes(busca.toLowerCase()));
  const maxHist = Math.max(1, ...p.historico.map((h) => h.total));
  const mediaHist = p.historico.slice(0, -1).filter((h) => h.total > 0);
  const media = mediaHist.length ? mediaHist.reduce((a, h) => a + h.total, 0) / mediaHist.length : 0;

  return (
    <>
      <div className="cabecalho">
        <div>
          <h1>{empresa ? "Suprimentos" : "Gastos"} de {mesLongo(p.mes)}</h1>
          <p className="muted">
            {empresa ? "Despesas da empresa. Elas descontam do lucro dos serviços." : "Compras parceladas entram uma parcela por mês."}
          </p>
        </div>
        <div className="nav-mes">
          <Link className="btn pequeno" href={`${base}?mes=${somaMes(p.mes, -1)}`} aria-label="Mês anterior">←</Link>
          <input
            type="month"
            value={p.mes}
            onChange={(e) => e.target.value && router.push(`${base}?mes=${e.target.value}`)}
            aria-label="Escolher mês"
          />
          <Link className="btn pequeno" href={`${base}?mes=${somaMes(p.mes, 1)}`} aria-label="Próximo mês">→</Link>
        </div>
      </div>

      {categoria && (
        <div className="filtro-ativo">
          Filtrando por <b>{categoria}</b>
          <button type="button" className="btn pequeno" onClick={() => setCategoria(null)}>Limpar filtro ✕</button>
        </div>
      )}

      <section className="cards">
        <div className="kpi destaque">
          <span>{categoria ? `Gasto em ${categoria}` : empresa ? "Suprimentos no mês" : "Total gasto no mês"}</span>
          <strong>{brl.format(totalAtual)}</strong>
          <Delta atual={totalAtual} anterior={mesCorrente ? anteriorMesmoDia : totalAnterior} />
        </div>
        {empresa ? (
          <>
        <div className="kpi">
          <span>Mês anterior</span>
          <strong>{brl.format(totalAnterior)}</strong>
          <span className="var neutro">
            {mesCorrente ? `até o dia ${diaHoje}: ${brl.format(anteriorMesmoDia)}` : `${anterior.length} lançamentos`}
          </span>
        </div>
        <div className="kpi">
          <span>Média por dia</span>
          <strong>{brl.format(totalAtual / Math.max(1, diasDecorridos))}</strong>
          <span className="var neutro">{atual.length} lançamento{atual.length === 1 ? "" : "s"}</span>
        </div>
          </>
        ) : (
          <>
            <div className="kpi">
              <span>Entradas do mês</span>
              <strong className="pos">{brl.format(p.entradas?.atual ?? 0)}</strong>
              {p.entradas?.anterior ? (
                <Delta atual={p.entradas.atual} anterior={p.entradas.anterior} menorMelhor={false} />
              ) : (
                <Link href="/gastos/entradas" className="var sublinhado">lançar salário e extras</Link>
              )}
            </div>
            <div className="kpi">
              <span>Saldo do mês</span>
              <strong className={(p.entradas?.atual ?? 0) - totalGeral < 0 ? "neg" : "pos"}>{brl.format((p.entradas?.atual ?? 0) - totalGeral)}</strong>
              <span className="var neutro">
                entradas − gastos{p.reserva?.guardouMes ? ` · guardou ${brl.format(p.reserva.guardouMes)}` : ""}
              </span>
            </div>
          </>
        )}
        {empresa ? (
          <div className="kpi">
            <span>Lucro real da empresa</span>
            <strong className={(p.lucroServicos ?? 0) < 0 ? "neg" : "pos"}>{brl.format(p.lucroServicos ?? 0)}</strong>
            <span className="var neutro">serviços {brl.format(p.lucroBruto ?? 0)} − suprimentos {brl.format(totalGeral)}</span>
          </div>
        ) : (
          <div className="kpi">
            <span>Maior categoria</span>
            <strong>{categorias[0] && categorias[0].atual > 0 ? categorias[0].nome : "Nenhuma"}</strong>
            <span className="var neutro">
              {categorias[0] && categorias[0].atual > 0
                ? `${brl.format(categorias[0].atual)} · ${Math.round((categorias[0].atual / Math.max(1, totalGeral)) * 100)}% do mês`
                : "sem gastos no mês"}
            </span>
          </div>
        )}
      </section>

      {!empresa && (p.cartoes.length > 0 || p.reserva) && (
        <section className="faturas-mini">
          {p.reserva && (
            <Link href="/gastos/reserva" className="fatura-mini reserva-mini">
              <span className="muted">Reserva de emergência</span>
              <strong>{p.reserva.existe ? brl.format(p.reserva.saldo) : "Começar"}</strong>
              <span className="muted">
                {p.reserva.existe ? <>rendeu <b className="pos">{brl.format(p.reserva.rendeuMes)}</b> este mês</> : "registre quanto você tem guardado"}
              </span>
            </Link>
          )}
          {p.cartoes.map((c) => (
            <Link key={c.id} href={`/gastos/cartoes/${c.id}`} className="fatura-mini">
              <span className="muted">{c.nome} · fatura de {mesCurto(c.comp_atual)}</span>
              <strong>{brl.format(c.fatura_atual)}</strong>
              <span className="muted">vence {c.vencimento_atual.split("-").reverse().join("/")}</span>
              {c.limite ? (
                <span className="barra-limite" title={`Usado ${brl.format(c.em_aberto)} de ${brl.format(c.limite)}`}>
                  <i style={{ width: `${Math.min(100, (c.em_aberto / c.limite) * 100)}%` }} />
                </span>
              ) : null}
            </Link>
          ))}
        </section>
      )}

      <section className="card">
        <div className="card-topo">
          <h2>Gasto acumulado no mês</h2>
          <span className="legenda">
            <span><i className="l-atual" /> {mesCurto(p.mes)}</span>
            <span><i className="l-anterior" /> {mesCurto(somaMes(p.mes, -1))}</span>
          </span>
        </div>
        <Acumulado
          atual={atual}
          anterior={anterior}
          dias={Math.max(p.diasMes, p.diasMesAnterior)}
          ateDia={mesCorrente ? diaHoje : p.diasMes}
          diasAnterior={p.diasMesAnterior}
        />
      </section>

      <div className="duas-colunas">
        <section className="card">
          <div className="card-topo">
            <h2>Por categoria</h2>
            <span className="muted pequeno-txt">
              clique para filtrar · traço = {mesCurto(somaMes(p.mes, -1))} inteiro{mesCorrente ? ` · % vs. até dia ${diaHoje}` : ""}
            </span>
          </div>
          {categorias.length === 0 ? (
            <p className="vazio">Nenhum gasto neste mês ainda. Quando você lançar o primeiro, ele aparece aqui.</p>
          ) : (
            <ul className="hbarras">
              {categorias.map((c) => {
                const delta = c.base ? ((c.atual - c.base) / c.base) * 100 : null;
                return (
                  <li key={c.nome}>
                    <button
                      type="button"
                      className={`hbarra ${categoria === c.nome ? "sel" : ""} ${categoria && categoria !== c.nome ? "apagada" : ""}`}
                      onClick={() => setCategoria(categoria === c.nome ? null : c.nome)}
                      title={`${c.nome}: ${brl.format(c.atual)} (mês anterior ${brl.format(c.anterior)})`}
                    >
                      <span className="hb-nome">{c.nome}</span>
                      <span className="hb-trilha">
                        <span className="hb-barra" style={{ width: `${(c.atual / maxCat) * 100}%` }} />
                        {c.anterior > 0 && <span className="hb-marca" style={{ left: `${(c.anterior / maxCat) * 100}%` }} />}
                      </span>
                      <span className="hb-valor">
                        {brl0.format(c.atual)}
                        <small className={delta == null ? "muted" : delta > 0 ? "neg" : "pos"}>
                          {delta == null ? (c.atual ? "novo" : "") : pct(delta)}
                        </small>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="card">
          <div className="card-topo">
            <h2>Por forma de pagamento</h2>
            {categoria && <span className="muted pequeno-txt">só {categoria}</span>}
          </div>
          {formas.length === 0 ? (
            <p className="vazio">Nada por aqui ainda.</p>
          ) : (
            <ul className="hbarras">
              {formas.map((f) => (
                <li key={f.nome}>
                  <div className="hbarra estatica" title={`${f.nome}: ${brl.format(f.valor)}`}>
                    <span className="hb-nome">{f.nome}</span>
                    <span className="hb-trilha">
                      <span className="hb-barra" style={{ width: `${(f.valor / maxForma) * 100}%` }} />
                    </span>
                    <span className="hb-valor">
                      {brl0.format(f.valor)}
                      <small className="muted">{totalAtual ? `${Math.round((f.valor / totalAtual) * 100)}%` : ""}</small>
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}

          <h2 className="mt">Últimos 6 meses</h2>
          <div className="colunas">
            {p.historico.map((h) => (
              <Link key={h.mes} href={`${base}?mes=${h.mes}`} className={`coluna ${h.mes === p.mes ? "sel" : ""}`} title={`${mesCurto(h.mes)}: ${brl.format(h.total)}`}>
                <span className="col-valor">{brl0.format(h.total)}</span>
                <span className="col-trilha">
                  <span className="col-barra" style={{ height: `${(h.total / maxHist) * 100}%` }} />
                </span>
                <span className="col-rot">{mesCurto(h.mes)}</span>
              </Link>
            ))}
          </div>
          {media > 0 && <p className="muted pequeno-txt">Média dos 5 meses anteriores: {brl.format(media)}</p>}
        </section>
      </div>

      <section className="card">
        <div className="card-topo">
          <h2>{empresa ? "Compras" : "Lançamentos"} {categoria ? `de ${categoria}` : "do mês"}</h2>
          <input className="busca" placeholder="Buscar" value={busca} onChange={(e) => setBusca(e.target.value)} />
        </div>
        <ListaGastos itens={lista} />
      </section>
    </>
  );
}

export function ListaGastos({ itens, dataCompra = false, mostrarOrigem = false }: { itens: Lancamento[]; dataCompra?: boolean; mostrarOrigem?: boolean }) {
  if (!itens.length) return <p className="vazio">Nenhum lançamento por enquanto.</p>;
  return (
    <ul className="lista-gastos">
      {itens.map((l) => (
        <li key={`${l.id}-${l.parcela}`}>
          <Link href={l.origem === "empresa" ? `/suprimentos/${l.id}` : `/gastos/${l.id}`}>
            <span className="lg-data">{dataBR(dataCompra ? l.data_compra : l.data_ref)}</span>
            <span className="lg-desc">
              <span>
                <b>{l.descricao}</b>
                {l.parcelas > 1 && <span className="tag-parc">{l.parcela}/{l.parcelas}</span>}
                {l.automatico && <span className="tag-auto" title="Lançado automaticamente pelo iPhone">auto</span>}
                {mostrarOrigem && l.origem === "empresa" && <span className="tag-empresa">Empresa</span>}
              </span>
              <small className="muted">
                {l.categoria} · {l.forma_pagamento === "credito" && l.cartao ? `Crédito ${l.cartao}` : nomeForma(l.forma_pagamento)}
                {l.competencia ? ` · fatura ${mesCurto(l.competencia)}` : ""}
              </small>
            </span>
            <span className="lg-valor">{brl.format(l.valor)}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** Linha acumulada dia a dia, mês atual vs anterior, com crosshair e tooltip. */
function Acumulado({ atual, anterior, dias, ateDia, diasAnterior }: { atual: Lancamento[]; anterior: Lancamento[]; dias: number; ateDia: number; diasAnterior: number }) {
  const ref = useRef<SVGSVGElement>(null);
  const caixa = useRef<HTMLDivElement>(null);
  const [hover, setHover] = useState<number | null>(null);
  const [W, setW] = useState(760);
  useEffect(() => {
    const el = caixa.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(280, Math.round(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const acumular = (lista: Lancamento[], limite: number) => {
    const porDia = new Array(dias + 1).fill(0);
    for (const l of lista) porDia[Number(l.data_ref.slice(8, 10))] += l.valor;
    const out: number[] = [];
    let s = 0;
    for (let d = 1; d <= limite; d++) out.push((s += porDia[d]));
    return out;
  };
  const a = acumular(atual, ateDia);
  const b = acumular(anterior, diasAnterior);

  const estreito = W < 520;
  const max = Math.max(1, ...a, ...b) * 1.08;
  const H = estreito ? 200 : 240, pr = 12, pt = 12, pb = 26;
  const pl = Math.max(estreito ? 48 : 60, brl0.format(max).length * 7.2 + 14);
  const x = (d: number) => pl + ((d - 1) / Math.max(1, dias - 1)) * (W - pl - pr);
  const y = (v: number) => pt + (1 - v / max) * (H - pt - pb);
  const linha = (s: number[]) => s.map((v, i) => `${i ? "L" : "M"}${x(i + 1).toFixed(1)},${y(v).toFixed(1)}`).join("");
  const marcas = [0, 0.25, 0.5, 0.75, 1].map((f) => (max / 1.08) * f);

  const mover = (e: React.PointerEvent) => {
    const r = ref.current?.getBoundingClientRect();
    if (!r) return;
    const px = ((e.clientX - r.left) / r.width) * W;
    const d = Math.round(((px - pl) / (W - pl - pr)) * (dias - 1)) + 1;
    setHover(Math.min(dias, Math.max(1, d)));
  };

  const hv = hover != null ? { a: a[hover - 1], b: b[hover - 1] } : null;

  return (
    <div className="grafico rel" ref={caixa}>
      <svg ref={ref} width={W} height={H} viewBox={`0 0 ${W} ${H}`} onPointerMove={mover} onPointerLeave={() => setHover(null)} role="img" aria-label="Gasto acumulado por dia">
        {marcas.map((m, i) => (
          <g key={i}>
            <line x1={pl} x2={W - pr} y1={y(m)} y2={y(m)} className="grade" />
            <text x={pl - 8} y={y(m) + 4} textAnchor="end" className="eixo">{brl0.format(m)}</text>
          </g>
        ))}
        {(estreito ? [1, 10, 20, dias] : [1, 5, 10, 15, 20, 25, dias]).map((d) => (
          <text key={d} x={x(d)} y={H - 6} textAnchor="middle" className="eixo">{d}</text>
        ))}
        {b.length > 0 && <path d={linha(b)} className="ln-anterior" />}
        {a.length > 0 && <path d={linha(a)} className="ln-atual" />}
        {a.length > 0 && <circle cx={x(a.length)} cy={y(a[a.length - 1])} r={4.5} className="pt-atual" />}
        {hover != null && (
          <g>
            <line x1={x(hover)} x2={x(hover)} y1={pt} y2={H - pb} className="crosshair" />
            {hv?.b != null && <circle cx={x(hover)} cy={y(hv.b)} r={4} className="pt-anterior" />}
            {hv?.a != null && <circle cx={x(hover)} cy={y(hv.a)} r={4.5} className="pt-atual" />}
          </g>
        )}
      </svg>
      {hover != null && (
        <div className="tooltip" style={{ left: `${(x(hover) / W) * 100}%` }}>
          <b>Até o dia {hover}</b>
          <span><i className="l-atual" /> {hv?.a != null ? brl.format(hv.a) : "dia ainda não chegou"}</span>
          <span><i className="l-anterior" /> {hv?.b != null ? brl.format(hv.b) : "mês sem esse dia"}</span>
        </div>
      )}
    </div>
  );
}
