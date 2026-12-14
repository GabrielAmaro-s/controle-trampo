import Link from "next/link";
import { etapa } from "@/lib/status";
import { numeroWhats } from "@/lib/whatsapp";
import type { Servico } from "@/lib/db";
import { moeda, dataBR } from "@/lib/format";
import { alternarPago } from "@/app/actions";

export default function TabelaServicos({ servicos }: { servicos: Servico[] }) {
  if (!servicos.length) return <p className="vazio">Nenhum serviço encontrado.</p>;
  return (
    <div className="tabela-wrap">
      <table className="tabela">
        <thead>
          <tr>
            <th>Data</th>
            <th>Cliente</th>
            <th>Serviço</th>
            <th className="num">Custo</th>
            <th className="num">Cobrado</th>
            <th className="num">Lucro</th>
            <th>Pagamento</th>
          </tr>
        </thead>
        <tbody>
          {servicos.map((s) => (
            <tr key={s.id}>
              <td data-l="Data">{dataBR(s.data)}</td>
              <td data-l="Cliente"><Link href={`/servicos/${s.id}`}>{s.cliente}</Link></td>
              <td data-l="Serviço">
                <Link href={`/servicos/${s.id}`} className="desc">{s.descricao}</Link>
                {s.peca && <small className="muted"> · {s.peca}</small>}
                {s.status && s.status !== "entregue" && <span className={`etapa-tag etapa-${s.status}`}>{etapa(s.status).curto}</span>}
              </td>
              <td data-l="Custo" className="num muted">{moeda(s.custo_total)}</td>
              <td data-l="Cobrado" className="num">{moeda(s.total)}</td>
              <td data-l="Lucro" className={`num forte ${s.lucro < 0 ? "neg" : "pos"}`}>{moeda(s.lucro)}</td>
              <td data-l="Pagamento">
                <form action={alternarPago}>
                  <input type="hidden" name="id" value={s.id} />
                  <button className={`tag tag-pg ${s.pago ? "ok" : "pend"}`} title={s.pago ? "Marcar como a receber" : "Marcar como pago"}>
                    {s.pago ? "Pago" : "A receber"}
                  </button>
                  {numeroWhats(s.telefone) && (
                    <a href={`/servicos/${s.id}#whats`} className="link-recibo bt-recibo link-whats" title="Mandar mensagem no WhatsApp">
                      WhatsApp
                    </a>
                  )}
                  <a href={`/api/recibo/${s.id}`} target="_blank" rel="noopener" className="link-recibo bt-recibo" title="Abrir recibo em PDF">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z" /><path d="M14 3v6h6M9 14h6M9 17h4" /></svg>
                    Recibo
                  </a>
                </form>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
