"use client";

import { useState } from "react";
import { MODELOS, linkWhats, numeroWhats, type DadosMensagem } from "@/lib/whatsapp";

export default function AvisoWhatsapp({ telefone, dados, padrao }: { telefone: string | null; dados: DadosMensagem; padrao: string }) {
  const [modelo, setModelo] = useState(padrao);
  const [texto, setTexto] = useState(() => (MODELOS.find((m) => m.id === padrao) ?? MODELOS[0]).texto(dados));
  const numero = numeroWhats(telefone);

  return (
    <section className="card aviso-whats" id="whats">
      <div className="card-topo">
        <h2>Avisar o cliente</h2>
        {numero && <span className="muted">WhatsApp {telefone}</span>}
      </div>
      {!numero ? (
        <p className="muted">Preenche o <b>WhatsApp do cliente</b> no formulário abaixo e salva para mandar mensagens prontas.</p>
      ) : (
        <>
          <div className="chips">
            {MODELOS.map((m) => (
              <button
                key={m.id}
                type="button"
                className={`chip ${modelo === m.id ? "ativo" : ""}`}
                onClick={() => {
                  setModelo(m.id);
                  setTexto(m.texto(dados));
                }}
              >
                {m.nome}
              </button>
            ))}
          </div>
          <textarea value={texto} onChange={(e) => setTexto(e.target.value)} rows={6} aria-label="Mensagem" />
          <a className="btn btn-whats" href={linkWhats(telefone, texto) ?? "#"} target="_blank" rel="noopener">
            Abrir no WhatsApp
          </a>
        </>
      )}
    </section>
  );
}
