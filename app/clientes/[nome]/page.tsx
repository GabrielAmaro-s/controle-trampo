import Link from "next/link";
import { notFound } from "next/navigation";
import Shell from "@/components/Shell";
import TabelaServicos from "@/components/TabelaServicos";
import { exigirUsuario } from "@/lib/auth";
import { cliente } from "@/lib/clientes";
import { dadosEmissor } from "@/lib/recibo";
import { moeda, dataBR, addDias, hoje } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function Cliente({ params }: { params: Promise<{ nome: string }> }) {
  const u = await exigirUsuario("profissional");
  const chave = decodeURIComponent((await params).nome).trim().toLowerCase();
  const [dados, em] = await Promise.all([cliente(u.id, chave), dadosEmissor(u.id, u.nome ?? null)]);
  if (!dados) notFound();
  const { resumo: c, servicos } = dados;
  const ticket = c.qtd ? c.total / c.qtd : 0;
  const hj = hoje();
  const emGarantia = em.garantia_dias > 0 ? servicos.filter((s) => addDias(s.data, em.garantia_dias) >= hj) : [];

  return (
    <Shell ativo="clientes">
      <p className="muted"><Link href="/clientes" className="sublinhado">← Clientes</Link></p>
      <div className="cabecalho">
        <div>
          <h1>{c.nome}</h1>
          <p className="muted">Cliente desde {dataBR(c.primeiro)} · último serviço em {dataBR(c.ultimo)}</p>
        </div>
        <Link href="/servicos/novo" className="btn primario">+ Novo serviço</Link>
      </div>

      <section className="cards">
        <div className="kpi"><span>Serviços</span><strong>{c.qtd}</strong><span className="var neutro">ticket médio {moeda(ticket)}</span></div>
        <div className="kpi"><span>Total pago a ti</span><strong>{moeda(c.total - c.a_receber)}</strong><span className="var neutro">lucro {moeda(c.lucro)}</span></div>
        <div className="kpi"><span>A receber</span><strong className={c.a_receber > 0 ? "neg" : ""}>{moeda(c.a_receber)}</strong></div>
        <div className="kpi"><span>Em garantia</span><strong>{emGarantia.length}</strong><span className="var neutro">{em.garantia_dias} dias de garantia</span></div>
      </section>

      {c.equipamentos.length > 0 && (
        <section className="card">
          <h2>Equipamentos</h2>
          <div className="chips">
            {c.equipamentos.map((e) => (
              <span key={e} className="chip">{e}</span>
            ))}
          </div>
        </section>
      )}

      {emGarantia.length > 0 && (
        <p className="aviso">
          {emGarantia.length === 1 ? "1 serviço ainda está" : `${emGarantia.length} serviços ainda estão`} na garantia:{" "}
          {emGarantia.map((s, i) => (
            <span key={s.id}>
              {i ? ", " : ""}
              <Link href={`/servicos/${s.id}`} className="sublinhado">{s.descricao}</Link> (até {dataBR(addDias(s.data, em.garantia_dias))})
            </span>
          ))}
          .
        </p>
      )}

      <section className="card">
        <h2>Histórico</h2>
        <TabelaServicos servicos={servicos} />
      </section>
    </Shell>
  );
}
