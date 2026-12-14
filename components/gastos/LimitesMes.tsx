import Link from "next/link";
import { usoDosLimites } from "@/lib/limites";
import { moeda } from "@/lib/format";

/** Barras de limite por categoria no painel. */
export default async function LimitesMes({ uid, mes, hoje }: { uid: number; mes: string; hoje: string }) {
  const uso = await usoDosLimites(uid, mes, hoje);
  if (!uso.length) return null;
  const estourados = uso.filter((u) => u.pct >= 100).length;
  const perto = uso.filter((u) => u.pct >= 80 && u.pct < 100).length;
  return (
    <section className="card limites-mes">
      <div className="card-topo">
        <h2>Limites do mês</h2>
        <Link href="/gastos/limites" className="muted">Ajustar →</Link>
      </div>
      {(estourados > 0 || perto > 0) && (
        <p className={`lm-alerta ${estourados ? "neg" : "atencao"}`}>
          {estourados > 0 && `${estourados} categoria${estourados === 1 ? " passou" : "s passaram"} do limite. `}
          {perto > 0 && `${perto} já ${perto === 1 ? "está" : "estão"} acima de 80%.`}
        </p>
      )}
      <ul>
        {uso.map((u) => {
          const nivel = u.pct >= 100 ? "estourou" : u.pct >= 80 ? "perto" : "ok";
          return (
            <li key={u.categoria}>
              <div className="lm-linha">
                <b>{u.categoria}</b>
                <span>
                  {moeda(u.gasto)} <span className="muted">de {moeda(u.limite)}</span>
                </span>
              </div>
              <div className={`lm-barra ${nivel}`} role="progressbar" aria-valuenow={Math.round(u.pct)} aria-valuemin={0} aria-valuemax={100} aria-label={`${u.categoria}: ${Math.round(u.pct)}% do limite`}>
                <span style={{ width: `${Math.min(100, u.pct)}%` }} />
              </div>
              <small className="muted">
                {u.pct >= 100 ? `passou ${moeda(u.gasto - u.limite)}` : `sobram ${moeda(u.limite - u.gasto)}`} · {Math.floor(u.pct)}%
                {u.previsto !== null && u.previsto > u.limite && u.pct < 100 && <span className="lm-prev"> · no ritmo atual fecha em {moeda(u.previsto)}</span>}
              </small>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
