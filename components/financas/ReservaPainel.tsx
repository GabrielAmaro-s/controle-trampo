"use client";

import { useActionState, useEffect, useMemo, useRef, useState } from "react";
import { calcular, projetar, taxaEfetivaAA, type Movimento, type Taxa } from "@/lib/reserva";
import { salvarMovimento, excluirMovimento, salvarConfigReserva, salvarTaxaCdi, excluirTaxaCdi } from "@/app/gastos/financas-actions";
import { mesCurto } from "@/lib/fatura";

const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const brl0 = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
const num = (n: number, c = 2) => n.toLocaleString("pt-BR", { minimumFractionDigits: c, maximumFractionDigits: c });
const dataBR = (iso: string) => iso.split("-").reverse().join("/");

type Props = {
  movimentos: (Movimento & { id: number; observacao: string | null })[];
  taxas: Taxa[];
  pct: number;
  isento: boolean;
  hoje: string;
};

export default function ReservaPainel({ movimentos, taxas, pct, isento, hoje }: Props) {
  const r = useMemo(() => calcular(movimentos, taxas, pct, hoje, isento), [movimentos, taxas, pct, hoje, isento]);
  const porMes = Math.pow(r.fatorHoje, 21) - 1;
  const rendeMes = r.saldoBruto * porMes;
  const rendeDia = r.saldoBruto * (r.fatorHoje - 1);
  const efetiva = taxaEfetivaAA(r.taxaAtual, pct);
  const meses = [...r.rendimentoPorMes.entries()].sort((a, b) => b[0].localeCompare(a[0])).slice(0, 12);
  const mesAtual = hoje.slice(0, 7);

  return (
    <>
      <section className="cards">
        <div className="kpi destaque">
          <span>Saldo estimado hoje</span>
          <strong>{brl.format(r.saldoBruto)}</strong>
          <span className="var neutro" style={{ color: "#94a3b8" }}>aplicado {brl.format(r.aportadoAtual)}</span>
        </div>
        <div className="kpi">
          <span>Já rendeu</span>
          <strong className="pos">{brl.format(r.rendimentoTotal)}</strong>
          <span className="var neutro">este mês: {brl.format(r.rendimentoPorMes.get(mesAtual) ?? 0)}</span>
        </div>
        <div className="kpi">
          <span>Se resgatar tudo hoje</span>
          <strong>{brl.format(r.saldoLiquido)}</strong>
          <span className="var neutro">{isento ? "isento de IR" : `IR ${brl.format(r.ir)}${r.iof > 0.005 ? ` · IOF ${brl.format(r.iof)}` : ""}`}</span>
        </div>
        <div className="kpi">
          <span>Rendendo agora</span>
          <strong>{brl.format(rendeMes)}<small className="muted"> /mês</small></strong>
          <span className="var neutro">{brl.format(rendeDia)} por dia útil · {num(efetiva)}% a.a.</span>
        </div>
      </section>

      <p className="dica">
        Estimativa com {num(pct, 0)}% do CDI ({num(r.taxaAtual)}% a.a. hoje), juros só em dias úteis e feriados nacionais descontados. O valor no banco pode variar alguns centavos.
      </p>

      {r.serie.length > 1 && (
        <section className="card">
          <div className="card-topo">
            <h2>Evolução da reserva</h2>
            <span className="legenda">
              <span><i className="l-atual" /> Saldo</span>
              <span><i className="l-anterior" /> Quanto você colocou</span>
            </span>
          </div>
          <Evolucao serie={r.serie} />
        </section>
      )}

      <div className="duas-colunas">
        <section className="card">
          <h2>Guardar ou resgatar</h2>
          <MovimentoForm hoje={hoje} saldo={r.saldoBruto} />
          <h2 className="mt">Movimentações</h2>
          {movimentos.length === 0 ? (
            <p className="vazio">Nenhum aporte ainda. Registre o valor que você já tem guardado, com a data em que aplicou.</p>
          ) : (
            <ul className="lista-mov">
              {[...movimentos].reverse().map((m) => (
                <li key={m.id}>
                  <span className="lg-data">{dataBR(m.data)}</span>
                  <span className="lg-desc">
                    <b>{m.tipo === "aporte" ? "Aporte" : "Resgate"}</b>
                    {m.observacao && <small className="muted">{m.observacao}</small>}
                  </span>
                  <span className={`lg-valor ${m.tipo === "aporte" ? "pos" : "neg"}`}>{m.tipo === "aporte" ? "+" : "−"} {brl.format(m.valor)}</span>
                  <form action={excluirMovimento}>
                    <input type="hidden" name="id" value={m.id} />
                    <button className="x" title="Excluir" aria-label="Excluir movimentação">✕</button>
                  </form>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card">
          <h2>Rendimento mês a mês</h2>
          {meses.length === 0 ? (
            <p className="vazio">Ainda sem rendimento. Ele aparece assim que você registrar o primeiro aporte.</p>
          ) : (
            <table className="tabela simples">
              <thead><tr><th>Mês</th><th className="num">Rendeu (bruto)</th></tr></thead>
              <tbody>
                {meses.map(([m, v]) => (
                  <tr key={m}>
                    <td>{mesCurto(m)}{m === mesAtual ? <small className="muted"> (até hoje)</small> : null}</td>
                    <td className="num pos">{brl.format(v)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          <Simulador saldo={r.saldoBruto} taxa={r.taxaAtual} pct={pct} />
        </section>
      </div>

      <section className="card">
        <h2>Configuração do rendimento</h2>
        <div className="duas-colunas config-res">
          <ConfigForm pct={pct} isento={isento} />
          <TaxasCdi taxas={taxas} hoje={hoje} />
        </div>
      </section>
    </>
  );
}

function MovimentoForm({ hoje, saldo }: { hoje: string; saldo: number }) {
  const [estado, acao, enviando] = useActionState(salvarMovimento, {});
  const [tipo, setTipo] = useState<"aporte" | "resgate">("aporte");
  return (
    <form action={acao} className="form">
      <div className="segmentado duas">
        <button type="button" className={tipo === "aporte" ? "ativo" : ""} onClick={() => setTipo("aporte")}>Guardar (aporte)</button>
        <button type="button" className={tipo === "resgate" ? "ativo" : ""} onClick={() => setTipo("resgate")}>Resgatar</button>
      </div>
      <input type="hidden" name="tipo" value={tipo} />
      <div className="grid2">
        <label>
          Valor
          <input name="valor" inputMode="decimal" placeholder="0,00" required className="valor-grande" />
        </label>
        <label>
          Data
          <input type="date" name="data" defaultValue={hoje} max={hoje} required />
        </label>
      </div>
      <input name="observacao" placeholder="Observação (opcional)" />
      {tipo === "resgate" && <p className="dica">Saldo estimado disponível: {brl.format(saldo)}. O resgate sai dos aportes mais antigos primeiro.</p>}
      {estado?.erro && <p className="erro">{estado.erro}</p>}
      <div className="acoes">
        <button className="btn primario" disabled={enviando}>{enviando ? "Salvando..." : tipo === "aporte" ? "Guardar na reserva" : "Registrar resgate"}</button>
      </div>
    </form>
  );
}

function Simulador({ saldo, taxa, pct }: { saldo: number; taxa: number; pct: number }) {
  const [aporte, setAporte] = useState("500");
  const [meses, setMeses] = useState(12);
  const a = Number(aporte.replace(/\./g, "").replace(",", ".")) || 0;
  const proj = useMemo(() => projetar(saldo, taxa, pct, meses, a), [saldo, taxa, pct, meses, a]);
  const fim = proj[proj.length - 1];
  const rendimento = fim ? fim.saldo - saldo - fim.aportado : 0;
  const max = Math.max(1, ...proj.map((p) => p.saldo));
  return (
    <div className="simulador">
      <h2 className="mt">Simulador</h2>
      <div className="grid2">
        <label>
          Guardando por mês
          <input inputMode="decimal" value={aporte} onChange={(e) => setAporte(e.target.value)} />
        </label>
        <label>
          Por {meses} {meses === 1 ? "mês" : "meses"}
          <input type="range" min={1} max={60} value={meses} onChange={(e) => setMeses(Number(e.target.value))} />
        </label>
      </div>
      {fim && (
        <>
          <p className="sim-res">
            Em {meses} {meses === 1 ? "mês" : "meses"} você teria <b>{brl.format(fim.saldo)}</b>: {brl.format(saldo)} de hoje + {brl.format(fim.aportado)} guardados + <b className="pos">{brl.format(rendimento)}</b> de rendimento (bruto).
          </p>
          <div className="sim-barras" aria-hidden>
            {proj.map((p) => (
              <span key={p.mes} title={`Mês ${p.mes}: ${brl.format(p.saldo)}`} style={{ height: `${(p.saldo / max) * 100}%` }} />
            ))}
          </div>
          <p className="muted pequeno-txt">Supõe que o CDI fique em {num(taxa)}% a.a. o tempo todo. Antes do IR.</p>
        </>
      )}
    </div>
  );
}

function ConfigForm({ pct, isento }: { pct: number; isento: boolean }) {
  const [estado, acao, enviando] = useActionState(salvarConfigReserva, {});
  return (
    <form action={acao} className="form">
      <label>
        Rende quantos % do CDI
        <input name="pct" inputMode="decimal" defaultValue={String(pct).replace(".", ",")} required />
      </label>
      <label className="check">
        <input type="checkbox" name="isento" defaultChecked={isento} /> Isento de IR (LCI, LCA)
      </label>
      {estado?.erro && <p className="erro">{estado.erro}</p>}
      {estado?.ok && <p className="pos pequeno-txt">Salvo.</p>}
      <div className="acoes"><button className="btn" disabled={enviando}>Salvar</button></div>
    </form>
  );
}

function TaxasCdi({ taxas, hoje }: { taxas: Taxa[]; hoje: string }) {
  const [estado, acao, enviando] = useActionState(salvarTaxaCdi, {});
  const vigente = [...taxas].filter((t) => t.desde <= hoje).pop()?.desde;
  return (
    <div>
      <p className="rotulo">CDI ao ano</p>
      <p className="dica">Quando o Copom mudar a Selic, adicione a nova taxa a partir da data em que passou a valer. O cálculo usa a taxa certa em cada período.</p>
      <ul className="lista-taxas">
        {[...taxas].reverse().map((t) => (
          <li key={t.desde}>
            <span>{t.desde <= "2000-01-01" ? "Taxa inicial" : `Desde ${dataBR(t.desde)}`}</span>
            <b>{num(t.taxa_aa)}%</b>
            {t.desde === vigente && <small className="pos">vigente</small>}
            {t.desde > hoje && <small className="muted">a partir de {dataBR(t.desde)}</small>}
            {taxas.length > 1 && (
              <form action={excluirTaxaCdi}>
                <input type="hidden" name="desde" value={t.desde} />
                <button className="x" title="Excluir" aria-label="Excluir taxa">✕</button>
              </form>
            )}
          </li>
        ))}
      </ul>
      <form action={acao} className="taxa-form">
        <input name="taxa" inputMode="decimal" placeholder="Ex.: 13,40" required aria-label="Nova taxa CDI ao ano" />
        <input type="date" name="desde" defaultValue={hoje} required aria-label="Desde" />
        <button className="btn pequeno" disabled={enviando}>Adicionar</button>
      </form>
      {estado?.erro && <p className="erro">{estado.erro}</p>}
    </div>
  );
}

/** Saldo e valor aplicado ao longo do tempo, com tooltip. */
function Evolucao({ serie }: { serie: { data: string; saldo: number; aportado: number }[] }) {
  const caixa = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(760);
  const [hover, setHover] = useState<number | null>(null);
  useEffect(() => {
    const el = caixa.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(280, Math.round(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const pts = useMemo(() => {
    if (serie.length <= 400) return serie;
    const passo = Math.ceil(serie.length / 400);
    return serie.filter((_, i) => i % passo === 0 || i === serie.length - 1);
  }, [serie]);

  const estreito = W < 520;
  const H = estreito ? 200 : 240, pr = 12, pt = 12, pb = 26;
  const topo = Math.max(1, ...pts.map((p) => p.saldo));
  const base = Math.max(0, Math.min(...pts.map((p) => Math.min(p.saldo, p.aportado))) * 0.96);
  const max = topo + (topo - base) * 0.06;
  const pl = Math.max(estreito ? 56 : 68, ("R$ " + Math.round(max).toLocaleString("pt-BR")).length * 7.2 + 14);
  const x = (i: number) => pl + (i / Math.max(1, pts.length - 1)) * (W - pl - pr);
  const y = (v: number) => pt + (1 - (v - base) / Math.max(1, max - base)) * (H - pt - pb);
  const linha = (k: "saldo" | "aportado") => pts.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p[k]).toFixed(1)}`).join("");
  const marcasX = Array.from({ length: estreito ? 3 : 5 }, (_, k) => Math.round((k / ((estreito ? 3 : 5) - 1)) * (pts.length - 1)));

  const mover = (e: React.PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * W;
    setHover(Math.min(pts.length - 1, Math.max(0, Math.round(((px - pl) / (W - pl - pr)) * (pts.length - 1)))));
  };
  const h = hover != null ? pts[hover] : null;

  return (
    <div className="grafico rel" ref={caixa}>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} onPointerMove={mover} onPointerLeave={() => setHover(null)} role="img" aria-label="Evolução da reserva">
        {[0, 0.5, 1].map((f) => {
          const v = base + (topo - base) * f;
          return (
            <g key={f}>
              <line x1={pl} x2={W - pr} y1={y(v)} y2={y(v)} className="grade" />
              <text x={pl - 8} y={y(v) + 4} textAnchor="end" className="eixo">{brl0.format(v)}</text>
            </g>
          );
        })}
        {marcasX.map((i) => (
          <text key={i} x={x(i)} y={H - 6} textAnchor={i === 0 ? "start" : i === pts.length - 1 ? "end" : "middle"} className="eixo">{dataBR(pts[i].data).slice(0, estreito ? 5 : 10)}</text>
        ))}
        <path d={linha("aportado")} className="ln-anterior" />
        <path d={linha("saldo")} className="ln-atual" />
        {h && hover != null && (
          <g>
            <line x1={x(hover)} x2={x(hover)} y1={pt} y2={H - pb} className="crosshair" />
            <circle cx={x(hover)} cy={y(h.aportado)} r={4} className="pt-anterior" />
            <circle cx={x(hover)} cy={y(h.saldo)} r={4.5} className="pt-atual" />
          </g>
        )}
      </svg>
      {h && hover != null && (
        <div className="tooltip" style={{ left: `${Math.min(85, Math.max(15, (x(hover) / W) * 100))}%` }}>
          <b>{dataBR(h.data)}</b>
          <span><i className="l-atual" /> Saldo {brl.format(h.saldo)}</span>
          <span><i className="l-anterior" /> Colocou {brl.format(h.aportado)}</span>
          <span className="pos">Rendeu {brl.format(h.saldo - h.aportado)}</span>
        </div>
      )}
    </div>
  );
}
