import { exigirUsuario } from "@/lib/auth";
import { usaPessoal } from "@/lib/jwt";
import Link from "next/link";
import { notFound } from "next/navigation";
import Shell from "@/components/Shell";
import SubNav from "@/components/gastos/SubNav";
import CartaoForm from "@/components/gastos/CartaoForm";
import BotaoExcluir from "@/components/BotaoExcluir";
import { ListaGastos } from "@/components/gastos/PainelGastos";
import { alternarFaturaPaga, excluirCartao } from "@/app/gastos/actions";
import { listarCartoes, faturasDoCartao, lancamentos } from "@/lib/gastos";
import { mesCurto, mesLongo } from "@/lib/fatura";
import { moeda, dataBR } from "@/lib/format";

export const dynamic = "force-dynamic";

const STATUS: Record<string, string> = { aberta: "Aberta", fechada: "Fechada", vencida: "Vencida", paga: "Paga", futura: "Futura" };

export default async function CartaoDetalhe({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ fatura?: string; editar?: string }> }) {
  const u = await exigirUsuario();
  const id = Number((await params).id);
  const sp = await searchParams;
  const cartao = (await listarCartoes(u.id)).find((c) => c.id === id);
  if (!cartao) notFound();
  const faturas = await faturasDoCartao(u.id, cartao);
  const sel = faturas.find((f) => f.competencia === sp.fatura) ?? faturas.find((f) => f.status === "aberta") ?? faturas[0];
  const itens = sel ? await lancamentos(u.id, { competencia: sel.competencia, cartaoId: id }) : [];

  return (
    <Shell ativo={usaPessoal(u.modulos) ? "gastos" : "suprimentos"}>
      <SubNav ativo="cartoes" modo={usaPessoal(u.modulos) ? "pessoal" : "empresa"} />
      <div className="cabecalho">
        <div>
          <h1>{cartao.nome}</h1>
          <p className="muted">Fecha dia {cartao.dia_fechamento} · vence dia {cartao.dia_vencimento}{cartao.limite ? ` · limite ${moeda(cartao.limite)}` : ""}</p>
        </div>
        <div className="acoes">
          <Link href={sp.editar ? `/gastos/cartoes/${id}` : `/gastos/cartoes/${id}?editar=1`} className="btn">{sp.editar ? "Fechar edição" : "Editar cartão"}</Link>
          <BotaoExcluir id={id} acao={excluirCartao} />
        </div>
      </div>

      {sp.editar && (
        <section className="card">
          <CartaoForm cartao={cartao} />
          <p className="dica">Excluir o cartão mantém os gastos, mas eles deixam de aparecer nas faturas.</p>
        </section>
      )}

      <div className="faturas-layout">
        <section className="card">
          <h2>Faturas</h2>
          <ul className="lista-faturas">
            {faturas.map((f) => (
              <li key={f.competencia}>
                <Link href={`/gastos/cartoes/${id}?fatura=${f.competencia}`} className={sel?.competencia === f.competencia ? "sel" : ""}>
                  <span>
                    <b>{mesCurto(f.competencia)}</b>
                    <small className="muted">vence {dataBR(f.vencimento)}</small>
                  </span>
                  <span className="num">
                    {moeda(f.total)}
                    <small className={`status st-${f.status}`}>{STATUS[f.status]}</small>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        {sel && (
          <section className="card">
            <div className="card-topo">
              <div>
                <h2>Fatura de {mesLongo(sel.competencia)}</h2>
                <p className="muted">Fecha {dataBR(sel.fechamento)} · vence {dataBR(sel.vencimento)} · {sel.qtd} lançamento{sel.qtd === 1 ? "" : "s"}</p>
              </div>
              <div className="total-fatura">
                <strong>{moeda(sel.total)}</strong>
                <span className={`status st-${sel.status}`}>{STATUS[sel.status]}{sel.pago_em ? ` em ${dataBR(sel.pago_em)}` : ""}</span>
              </div>
            </div>
            {sel.status !== "futura" && sel.total > 0 && (
              <form action={alternarFaturaPaga} className="mb">
                <input type="hidden" name="cartao_id" value={id} />
                <input type="hidden" name="competencia" value={sel.competencia} />
                <button className={`btn ${sel.paga ? "" : "primario"}`}>{sel.paga ? "Desmarcar pagamento" : "Marcar fatura como paga"}</button>
              </form>
            )}
            <ListaGastos itens={itens} dataCompra mostrarOrigem />
          </section>
        )}
      </div>
    </Shell>
  );
}
