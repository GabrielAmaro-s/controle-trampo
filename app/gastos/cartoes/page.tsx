import { exigirUsuario } from "@/lib/auth";
import { usaPessoal } from "@/lib/jwt";
import Link from "next/link";
import Shell from "@/components/Shell";
import SubNav from "@/components/gastos/SubNav";
import CartaoForm from "@/components/gastos/CartaoForm";
import { cartoesComFatura } from "@/lib/gastos";
import { mesCurto } from "@/lib/fatura";
import { moeda, dataBR } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function Cartoes() {
  const u = await exigirUsuario();
  const cartoes = await cartoesComFatura(u.id, false);
  return (
    <Shell ativo={usaPessoal(u.modulos) ? "gastos" : "suprimentos"}>
      <SubNav ativo="cartoes" modo={usaPessoal(u.modulos) ? "pessoal" : "empresa"} />
      <div className="cabecalho">
        <div>
          <h1>Cartões e faturas</h1>
          <p className="muted">Toda compra no crédito vai somando na fatura do cartão escolhido.</p>
        </div>
      </div>

      {cartoes.length > 0 && (
        <section className="grade-cartoes">
          {cartoes.map((c) => (
            <Link key={c.id} href={`/gastos/cartoes/${c.id}`} className={`cartao-card ${c.ativo ? "" : "inativo"}`}>
              <div className="cc-topo">
                <strong>{c.nome}</strong>
                <span>fecha dia {c.dia_fechamento} · vence dia {c.dia_vencimento}</span>
              </div>
              <span className="cc-rot">Fatura aberta ({mesCurto(c.comp_atual)})</span>
              <span className="cc-valor">{moeda(c.fatura_atual)}</span>
              <span className="cc-rot">Fecha em {dataBR(c.fechamento_atual)} · vence em {dataBR(c.vencimento_atual)}</span>
              {c.limite ? (
                <>
                  <span className="barra-limite clara"><i style={{ width: `${Math.min(100, (c.em_aberto / c.limite) * 100)}%` }} /></span>
                  <span className="cc-rot">Usado {moeda(c.em_aberto)} de {moeda(c.limite)} · disponível {moeda(Math.max(0, c.limite - c.em_aberto))}</span>
                </>
              ) : (
                <span className="cc-rot">Total ainda não pago: {moeda(c.em_aberto)}</span>
              )}
              {!c.ativo && <span className="cc-rot">Fora de uso</span>}
            </Link>
          ))}
        </section>
      )}

      <section className="card">
        <h2>Adicionar cartão</h2>
        <CartaoForm />
      </section>
    </Shell>
  );
}
