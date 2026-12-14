import Link from "next/link";
import { notFound } from "next/navigation";
import Shell from "@/components/Shell";
import OrcamentoForm from "@/components/OrcamentoForm";
import { exigirUsuario } from "@/lib/auth";
import { buscarOrcamento, SITUACOES } from "@/lib/orcamentos";
import { sugestoes } from "@/lib/sugestoes";
import { hoje, moeda, dataBR } from "@/lib/format";
import { aprovarOrcamento, mudarSituacao, excluirOrcamento } from "../actions";

export const dynamic = "force-dynamic";

export default async function VerOrcamento({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string }> }) {
  const u = await exigirUsuario("profissional");
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const [o, s, { ok }] = await Promise.all([buscarOrcamento(u.id, id), sugestoes(u.id), searchParams]);
  if (!o) notFound();
  const pdf = `/api/orcamento/${o.id}`;
  const sit = o.vencido ? "Vencido" : SITUACOES[o.situacao];

  return (
    <Shell ativo="orcamentos">
      <p className="muted"><Link href="/orcamentos" className="sublinhado">← Orçamentos</Link></p>
      {ok && <p className="sucesso">Orçamento salvo. <a href={pdf} target="_blank" rel="noopener" className="sublinhado"><b>Abrir o PDF</b></a> para mandar ao cliente.</p>}
      <div className="cabecalho">
        <div>
          <h1>Orçamento Nº {String(o.numero).padStart(4, "0")}</h1>
          <p className="muted">
            {o.cliente} · {moeda(o.total)} · válido até {dataBR(o.valido_ate)} · <span className={`orc-sit orc-${o.vencido ? "vencido" : o.situacao}`}>{sit}</span>
          </p>
        </div>
        <div className="acoes">
          <a href={pdf} target="_blank" rel="noopener" className="btn">📄 PDF</a>
          <a href={`${pdf}?baixar=1`} className="btn">Baixar</a>
        </div>
      </div>

      <section className="card orc-decisao">
        {o.situacao === "aprovado" && o.servico_id ? (
          <p>
            ✅ Aprovado e transformado em serviço. <Link href={`/servicos/${o.servico_id}`} className="sublinhado"><b>Abrir o serviço</b></Link>
          </p>
        ) : o.situacao === "recusado" ? (
          <>
            <p>O cliente recusou este orçamento.</p>
            <form action={mudarSituacao}>
              <input type="hidden" name="id" value={o.id} />
              <input type="hidden" name="situacao" value="pendente" />
              <button className="btn">Reabrir</button>
            </form>
          </>
        ) : (
          <>
            <p><b>O cliente respondeu?</b> Ao aprovar, o orçamento vira um serviço "a receber" com os mesmos valores.</p>
            <div className="acoes">
              <form action={aprovarOrcamento}>
                <input type="hidden" name="id" value={o.id} />
                <button className="btn primario">Aprovado: virar serviço</button>
              </form>
              <form action={mudarSituacao}>
                <input type="hidden" name="id" value={o.id} />
                <input type="hidden" name="situacao" value="recusado" />
                <button className="btn">Recusado</button>
              </form>
            </div>
          </>
        )}
      </section>

      <OrcamentoForm o={o} hoje={hoje()} clientes={s.clientes} acrescimoPadrao={s.acrescimoPadrao} />

      <form action={excluirOrcamento} className="excluir-orc">
        <input type="hidden" name="id" value={o.id} />
        <button className="link-mini">Excluir orçamento</button>
      </form>
    </Shell>
  );
}
