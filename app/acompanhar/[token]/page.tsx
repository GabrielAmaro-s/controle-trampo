import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { sql } from "@/lib/db";
import { dadosEmissor } from "@/lib/recibo";
import { ETAPAS } from "@/lib/status";
import { moeda, dataBR, addDias } from "@/lib/format";
import { Marca } from "@/components/Logo";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Acompanhar serviço", robots: { index: false, follow: false } };

type Linha = {
  usuario_id: number;
  nome_usuario: string | null;
  cliente: string;
  descricao: string;
  equipamento: string | null;
  status: string;
  data: string;
  atualizado: string;
  entregue_em: string | null;
  total: number;
  pago: boolean;
};

export default async function Acompanhar({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!/^[A-Za-z0-9_-]{8,40}$/.test(token)) notFound();
  const [s] = await sql<Linha>(
    `SELECT s.usuario_id,
       u.nome                                                         AS nome_usuario,
       s.cliente,
       s.descricao,
       s.equipamento,
       s.status,
       TO_CHAR(s.data, 'YYYY-MM-DD')                                  AS data,
       TO_CHAR(COALESCE(s.status_em, s.criado_em) AT TIME ZONE 'America/Sao_Paulo', 'DD/MM/YYYY "às" HH24:MI') AS atualizado,
       TO_CHAR(COALESCE(s.status_em, s.criado_em) AT TIME ZONE 'America/Sao_Paulo', 'YYYY-MM-DD') AS entregue_em,
       (s.valor_peca + s.valor_servico)::float8                       AS total,
       s.pago
FROM servicos AS s
JOIN usuarios AS u
  ON u.id = s.usuario_id
WHERE s.acompanhamento = $1`,
    [token],
  );
  if (!s) notFound();
  const em = await dadosEmissor(s.usuario_id, s.nome_usuario);
  const atual = Math.max(0, ETAPAS.findIndex((e) => e.id === s.status));
  const pronto = s.status === "pronto" || s.status === "entregue";
  const fone = em.telefone.replace(/\D/g, "");
  const zap = fone ? `https://wa.me/${fone.length <= 11 ? "55" + fone : fone}` : null;

  return (
    <main className="publico">
      <div className="publico-card">
        <div className="publico-topo">
          {em.titulo || em.nome ? <h1>{em.titulo || em.nome}</h1> : <Marca tamanho={28} />}
          <p className="muted">Olá, {s.cliente.split(" ")[0]}! Aqui está a situação do seu serviço.</p>
        </div>

        <div className="publico-servico">
          {s.equipamento && <strong>{s.equipamento}</strong>}
          <span>{s.descricao}</span>
          <small className="muted">Recebido em {dataBR(s.data)}</small>
        </div>

        <ol className="linha-tempo">
          {ETAPAS.map((e, i) => (
            <li key={e.id} className={i < atual ? "feita" : i === atual ? "atual" : ""}>
              <span className="bolinha" />
              <div>
                <b>{e.nome}</b>
                {i === atual && <small>{e.cliente} · atualizado em {s.atualizado}</small>}
              </div>
            </li>
          ))}
        </ol>

        {pronto && (
          <div className="publico-valor">
            <span>Total</span>
            <strong>{moeda(s.total)}</strong>
            <small className="muted">{s.pago ? "Pago, obrigado!" : "Pagamento na retirada"}</small>
          </div>
        )}
        {s.status === "entregue" && em.garantia_dias > 0 && s.entregue_em && (
          <p className="muted publico-garantia">Garantia de {em.garantia_dias} dias, até {dataBR(addDias(s.entregue_em, em.garantia_dias))}.</p>
        )}
        {zap && (
          <a className="btn primario publico-zap" href={zap} target="_blank" rel="noopener">
            Falar no WhatsApp
          </a>
        )}
      </div>
      <p className="publico-rodape muted">Feito com myControl</p>
    </main>
  );
}
