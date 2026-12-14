"use client";

import { useActionState } from "react";
import { salvarLimites } from "@/app/gastos/limites/actions";

const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const fmt = (n: number) => (Math.round(n * 100) / 100).toFixed(2).replace(".", ",");

export default function LimitesForm({ categorias, limites, medias }: { categorias: readonly string[]; limites: Record<string, number>; medias: Record<string, number> }) {
  const [estado, acao, enviando] = useActionState(salvarLimites, {});
  return (
    <form action={acao} className="form">
      <ul className="lista-limites">
        {categorias.map((c) => (
          <li key={c}>
            <label>
              <span>
                <b>{c}</b>
                {medias[c] ? <small className="muted">média {brl.format(medias[c])}/mês</small> : <small className="muted">sem gastos recentes</small>}
              </span>
              <input name={`lim_${c}`} inputMode="decimal" defaultValue={limites[c] ? fmt(limites[c]) : ""} placeholder="sem limite" aria-label={`Limite de ${c}`} />
            </label>
          </li>
        ))}
      </ul>
      {estado?.ok && <p className="sucesso">{estado.ok}</p>}
      <button className="btn primario" disabled={enviando}>{enviando ? "Salvando..." : "Salvar limites"}</button>
    </form>
  );
}
