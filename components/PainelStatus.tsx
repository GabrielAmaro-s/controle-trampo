"use client";

import { useState } from "react";
import { mudarStatus, gerarAcompanhamento, desligarAcompanhamento } from "@/app/actions";
import { ETAPAS } from "@/lib/status";

type Props = { id: number; status: string; acompanhamento: string | null; origem: string; cliente: string; equipamento: string | null };

export default function PainelStatus({ id, status, acompanhamento, origem, cliente, equipamento }: Props) {
  const atual = ETAPAS.findIndex((e) => e.id === status);
  const link = acompanhamento ? `${origem}/acompanhar/${acompanhamento}` : null;
  const [copiado, setCopiado] = useState(false);

  async function compartilhar() {
    if (!link) return;
    const texto = `Oi ${cliente.split(" ")[0]}! Acompanhe por aqui o andamento ${equipamento ? `do seu ${equipamento}` : "do seu serviço"}:`;
    try {
      if (navigator.share) await navigator.share({ title: "Acompanhar serviço", text: texto, url: link });
      else {
        await navigator.clipboard.writeText(`${texto} ${link}`);
        setCopiado(true);
        setTimeout(() => setCopiado(false), 1800);
      }
    } catch {
      /* compartilhamento cancelado */
    }
  }

  return (
    <section className="card painel-status">
      <div className="card-topo">
        <h2>Situação</h2>
        <span className={`etapa-tag etapa-${status}`}>{ETAPAS[atual]?.nome ?? "Entregue"}</span>
      </div>
      <ol className="etapas">
        {ETAPAS.map((e, i) => (
          <li key={e.id} className={i < atual ? "feita" : i === atual ? "atual" : ""}>
            <form action={mudarStatus}>
              <input type="hidden" name="id" value={id} />
              <input type="hidden" name="status" value={e.id} />
              <button disabled={i === atual} title={`Marcar como ${e.nome}`}>
                <span className="bolinha" />
                <span>{e.curto}</span>
              </button>
            </form>
          </li>
        ))}
      </ol>

      <div className="acompanhar">
        {link ? (
          <>
            <p className="muted">O cliente vê a situação em tempo real por este link, sem precisar de conta:</p>
            <div className="copiar-linha">
              <code>{link}</code>
              <button type="button" className="btn pequeno primario" onClick={compartilhar}>{copiado ? "Copiado" : "Enviar"}</button>
            </div>
            <form action={desligarAcompanhamento}>
              <input type="hidden" name="id" value={id} />
              <button className="link-mini">Desativar link</button>
            </form>
          </>
        ) : (
          <form action={gerarAcompanhamento} className="acompanhar-gerar">
            <input type="hidden" name="id" value={id} />
            <p className="muted">Gere um link para o cliente acompanhar o serviço pelo celular.</p>
            <button className="btn">Criar link para o cliente</button>
          </form>
        )}
      </div>
    </section>
  );
}
