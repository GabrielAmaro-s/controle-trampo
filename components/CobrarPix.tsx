"use client";

import { useState } from "react";

export default function CobrarPix({ svg, copiaCola, valor, chave }: { svg: string; copiaCola: string; valor: string; chave: string }) {
  const [ok, setOk] = useState(false);
  return (
    <section className="card cobrar-pix">
      <div className="pix-qr" dangerouslySetInnerHTML={{ __html: svg }} />
      <div className="pix-info">
        <h2>Cobrar por Pix</h2>
        <p className="muted">
          O cliente lê o QR Code no app do banco e o valor de <b>{valor}</b> já vem preenchido. Ou mande o código copia e cola.
        </p>
        <p className="muted pequeno-txt">Chave: {chave}</p>
        <button
          type="button"
          className="btn primario"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(copiaCola);
              setOk(true);
              setTimeout(() => setOk(false), 1800);
            } catch {
              /* sem permissão */
            }
          }}
        >
          {ok ? "Copiado!" : "Copiar Pix copia e cola"}
        </button>
      </div>
    </section>
  );
}
