import Link from "next/link";
import Shell from "@/components/Shell";
import { exigirUsuario } from "@/lib/auth";
import { listarOrcamentos, SITUACOES } from "@/lib/orcamentos";
import { moeda, dataBR } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function Orcamentos({ searchParams }: { searchParams: Promise<{ s?: string }> }) {
  const u = await exigirUsuario("profissional");
  const { s } = await searchParams;
  const lista = await listarOrcamentos(u.id, s);
  const todos = s ? await listarOrcamentos(u.id) : lista;
  const pend = todos.filter((o) => o.situacao === "pendente");
  const aprov = todos.filter((o) => o.situacao === "aprovado").length;
  const decididos = todos.filter((o) => o.situacao !== "pendente").length;

  return (
    <Shell ativo="orcamentos">
      <div className="cabecalho">
        <div>
          <h1>Orçamentos</h1>
          <p className="muted">
            {pend.length} aguardando resposta ({moeda(pend.reduce((a, o) => a + o.total, 0))})
            {decididos > 0 && ` · ${Math.round((aprov / decididos) * 100)}% aprovados`}
          </p>
        </div>
        <Link href="/orcamentos/novo" className="btn primario">+ Novo orçamento</Link>
      </div>

      <nav className="chips">
        <Link href="/orcamentos" className={`chip ${!s ? "ativo" : ""}`}>Todos</Link>
        {Object.entries(SITUACOES).map(([k, v]) => (
          <Link key={k} href={`/orcamentos?s=${k}`} className={`chip ${s === k ? "ativo" : ""}`}>{v}</Link>
        ))}
      </nav>

      <section className="card">
        {lista.length === 0 ? (
          <p className="vazio">Nenhum orçamento ainda. Crie um, mande o PDF para o cliente e, quando ele aprovar, vira serviço com um toque.</p>
        ) : (
          <ul className="lista-orc">
            {lista.map((o) => (
              <li key={o.id}>
                <Link href={`/orcamentos/${o.id}`}>
                  <span className="lo-num">Nº {String(o.numero).padStart(4, "0")}</span>
                  <span className="lo-info">
                    <b>{o.cliente}</b>
                    <small className="muted">{o.descricao}{o.equipamento ? ` · ${o.equipamento}` : ""} · {dataBR(o.data)}</small>
                  </span>
                  <span className="lo-valor">
                    <b>{moeda(o.total)}</b>
                    <span className={`orc-sit orc-${o.vencido ? "vencido" : o.situacao}`}>{o.vencido ? "Vencido" : SITUACOES[o.situacao]}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </Shell>
  );
}
