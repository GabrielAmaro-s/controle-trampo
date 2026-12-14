"use client";

import { useEffect, useState } from "react";

type Tema = "auto" | "claro" | "escuro";
const OPCOES: { id: Tema; nome: string; icone: string }[] = [
  { id: "auto", nome: "Automático", icone: "🌓" },
  { id: "claro", nome: "Claro", icone: "☀️" },
  { id: "escuro", nome: "Escuro", icone: "🌙" },
];

export default function EscolhaTema() {
  const [tema, setTema] = useState<Tema>("auto");
  useEffect(() => {
    const t = document.cookie.match(/(?:^|; )tema=(\w+)/)?.[1];
    if (t === "claro" || t === "escuro") setTema(t);
  }, []);
  const escolher = (t: Tema) => {
    setTema(t);
    document.cookie = `tema=${t}; path=/; max-age=31536000; samesite=lax`;
    const escuro = t === "escuro" || (t === "auto" && matchMedia("(prefers-color-scheme: dark)").matches);
    document.documentElement.classList.toggle("escuro", escuro);
  };
  return (
    <section className="card">
      <h2>Aparência</h2>
      <p className="muted mb">Automático segue o modo claro/escuro do celular ou computador.</p>
      <div className="tema-opcoes" role="radiogroup" aria-label="Tema">
        {OPCOES.map((o) => (
          <button key={o.id} type="button" role="radio" aria-checked={tema === o.id} className={tema === o.id ? "ativo" : ""} onClick={() => escolher(o.id)}>
            <span aria-hidden="true">{o.icone}</span>
            {o.nome}
          </button>
        ))}
      </div>
    </section>
  );
}
