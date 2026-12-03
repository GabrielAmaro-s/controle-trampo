export default function Variacao({ atual, anterior }: { atual: number; anterior: number }) {
  if (!anterior) return <span className="var neutro">sem base anterior</span>;
  const v = ((atual - anterior) / Math.abs(anterior)) * 100;
  const s = `${v >= 0 ? "▲" : "▼"} ${Math.abs(v).toLocaleString("pt-BR", { maximumFractionDigits: 0 })}%`;
  return <span className={`var ${v >= 0 ? "sobe" : "desce"}`}>{s} vs. período anterior</span>;
}
