"use client";

import { useState } from "react";
import type { Modulos } from "@/lib/jwt";

const OPCOES: { id: Modulos; ic: string; nome: string; desc: string }[] = [
  { id: "pessoal", ic: "👛", nome: "Pessoal", desc: "Gastos, entradas, cartões e reserva de emergência." },
  { id: "profissional", ic: "🛠", nome: "Profissional", desc: "Serviços, clientes, suprimentos e lucro da empresa." },
  { id: "ambos", ic: "✨", nome: "Os dois", desc: "Tudo, com as finanças pessoais separadas da empresa." },
];

export default function EscolhaModulos({ inicial = "ambos" }: { inicial?: Modulos }) {
  const [m, setM] = useState<Modulos>(inicial);
  return (
    <div className="campo">
      <span className="rotulo">O que você quer organizar?</span>
      <div className="modulos" role="radiogroup">
        {OPCOES.map((o) => (
          <button type="button" role="radio" aria-checked={m === o.id} key={o.id} className={`modulo ${m === o.id ? "ativo" : ""}`} onClick={() => setM(o.id)}>
            <span className="ic">{o.ic}</span>
            <b>{o.nome}</b>
            <span>{o.desc}</span>
          </button>
        ))}
      </div>
      <input type="hidden" name="modulos" value={m} />
    </div>
  );
}
