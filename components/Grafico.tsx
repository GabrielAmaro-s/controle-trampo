"use client";

import { useEffect, useRef, useState } from "react";
import type { Ponto } from "@/lib/relatorio";

const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });

export default function Grafico({ pontos }: { pontos: Ponto[] }) {
  const caixa = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(760);
  const [foco, setFoco] = useState<number | null>(null);
  useEffect(() => {
    const el = caixa.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(260, Math.round(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  if (!pontos.length) return null;
  const estreito = W < 520;
  const max = Math.max(1, ...pontos.map((p) => Math.max(p.faturamento, p.lucro)));
  const H = estreito ? 200 : 240, padB = 26, padT = 10;
  const padL = Math.max(estreito ? 50 : 56, ("R$ " + Math.round(max).toLocaleString("pt-BR")).length * 7.2 + 14);
  const min = Math.min(0, ...pontos.map((p) => p.lucro));
  const faixa = max - min;
  const y = (v: number) => padT + (H - padT - padB) * (1 - (v - min) / faixa);
  const larg = (W - padL) / pontos.length;
  const barra = Math.max(2, Math.min(28, larg * 0.36));
  const passoRotulo = Math.ceil(pontos.length / Math.max(2, Math.floor((W - padL) / (estreito ? 44 : 48))));
  const marcas = (estreito ? [0, 0.5, 1] : [0, 0.25, 0.5, 0.75, 1]).map((f) => min + faixa * f);
  const pf = foco != null ? pontos[foco] : null;

  return (
    <div className="grafico rel" ref={caixa}>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Faturamento e lucro por período" onPointerLeave={() => setFoco(null)}>
        {marcas.map((m, i) => (
          <g key={i}>
            <line x1={padL} x2={W} y1={y(m)} y2={y(m)} className="grade" />
            <text x={padL - 6} y={y(m) + 4} textAnchor="end" className="eixo">{brl.format(m)}</text>
          </g>
        ))}
        <line x1={padL} x2={W} y1={y(0)} y2={y(0)} className="zero" />
        {pontos.map((p, i) => {
          const cx = padL + larg * i + larg / 2;
          return (
            <g key={p.chave}>
              <title>{`${p.rotulo}: faturou ${brl.format(p.faturamento)}, lucro ${brl.format(p.lucro)} (${p.qtd} serviço${p.qtd === 1 ? "" : "s"})`}</title>
              <rect x={cx - larg / 2} y={padT} width={larg} height={H - padT - padB} fill={foco === i ? "rgba(15,118,110,.07)" : "transparent"} onPointerEnter={() => setFoco(i)} onPointerDown={() => setFoco(i)} />
              <rect x={cx - barra - 1} y={y(p.faturamento)} width={barra} height={Math.max(0, y(0) - y(p.faturamento))} rx={2} className="b-fat" />
              <rect
                x={cx + 1}
                y={p.lucro >= 0 ? y(p.lucro) : y(0)}
                width={barra}
                height={Math.abs(y(p.lucro) - y(0))}
                rx={2}
                className={p.lucro >= 0 ? "b-luc" : "b-neg"}
              />
              {i % passoRotulo === 0 && (
                <text x={cx} y={H - 8} textAnchor="middle" className="eixo">{p.rotulo}</text>
              )}
            </g>
          );
        })}
      </svg>
      {pf && foco != null && (
        <div className="tooltip" style={{ left: `${Math.min(82, Math.max(18, ((padL + larg * foco + larg / 2) / W) * 100))}%` }}>
          <b>{pf.rotulo}</b>
          <span>Faturou {brl.format(pf.faturamento)}</span>
          <span>Lucro {brl.format(pf.lucro)}</span>
          <span>{pf.qtd} serviço{pf.qtd === 1 ? "" : "s"}</span>
        </div>
      )}
      <div className="legenda">
        <span><i className="b-fat" /> Faturamento</span>
        <span><i className="b-luc" /> Lucro</span>
        {pontos.some((p) => p.lucro < 0) && <span><i className="b-neg" /> Prejuízo</span>}
      </div>
    </div>
  );
}
