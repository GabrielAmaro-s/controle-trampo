import type { Ponto } from "@/lib/relatorio";

const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });

export default function Grafico({ pontos }: { pontos: Ponto[] }) {
  if (!pontos.length) return null;
  const W = 760, H = 240, padL = 56, padB = 28, padT = 10;
  const max = Math.max(1, ...pontos.map((p) => Math.max(p.faturamento, p.lucro)));
  const min = Math.min(0, ...pontos.map((p) => p.lucro));
  const faixa = max - min;
  const y = (v: number) => padT + (H - padT - padB) * (1 - (v - min) / faixa);
  const larg = (W - padL) / pontos.length;
  const barra = Math.max(2, Math.min(28, larg * 0.36));
  const passoRotulo = Math.ceil(pontos.length / Math.floor((W - padL) / 48));
  const marcas = [0, 0.25, 0.5, 0.75, 1].map((f) => min + faixa * f);

  return (
    <div className="grafico">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Faturamento e lucro por período">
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
              <rect x={cx - larg / 2} y={padT} width={larg} height={H - padT - padB} fill="transparent" />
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
      <div className="legenda">
        <span><i className="b-fat" /> Faturamento</span>
        <span><i className="b-luc" /> Lucro</span>
        {pontos.some((p) => p.lucro < 0) && <span><i className="b-neg" /> Prejuízo</span>}
      </div>
    </div>
  );
}
