import Link from "next/link";
import { situacaoContas } from "@/lib/contas-fixas";
import { moeda, dataBR } from "@/lib/format";
import { pagar } from "@/app/gastos/fixas/actions";

/** Quadro no painel: contas vencendo nos próximos 7 dias e as que venceram sem lançar. */
export default async function ContasDoMes({ uid }: { uid: number }) {
  const lista = (await situacaoContas(uid)).filter((p) => !p.lancada);
  if (!lista.length) return null;
  const atrasadas = lista.filter((p) => p.dias < 0);
  return (
    <section className={`card contas-mes ${atrasadas.length ? "tem-atraso" : ""}`}>
      <div className="card-topo">
        <h2>Contas fixas</h2>
        <Link href="/gastos/fixas" className="muted">Gerenciar →</Link>
      </div>
      <ul>
        {lista.map((p) => (
          <li key={`${p.conta.id}-${p.mes}`}>
            <span className="cm-info">
              <b>{p.conta.descricao}</b>
              <small className={p.dias < 0 ? "neg" : p.dias <= 2 ? "cm-alerta" : "muted"}>
                {p.dias < 0 ? `venceu dia ${dataBR(p.vencimento).slice(0, 5)}` : p.dias === 0 ? "vence hoje" : p.dias === 1 ? "vence amanhã" : `vence em ${p.dias} dias (${dataBR(p.vencimento).slice(0, 5)})`}
                {p.conta.automatico ? " · lança sozinha" : ""}
              </small>
            </span>
            {p.conta.automatico && p.dias >= 0 ? (
              <span className="cm-valor">{moeda(p.conta.valor)}</span>
            ) : (
              <form action={pagar} className="cm-pagar">
                <input type="hidden" name="id" value={p.conta.id} />
                <input type="hidden" name="mes" value={p.mes} />
                <input name="valor" inputMode="decimal" defaultValue={p.conta.valor.toFixed(2).replace(".", ",")} aria-label={`Valor de ${p.conta.descricao}`} />
                <button className="btn pequeno primario">Paguei</button>
              </form>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
