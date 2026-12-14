import { exigirUsuario } from "@/lib/auth";
import Link from "next/link";
import Shell from "@/components/Shell";
import SubNav from "@/components/gastos/SubNav";
import EntradaForm from "@/components/financas/EntradaForm";
import BotaoExcluir from "@/components/BotaoExcluir";
import { excluirEntrada } from "@/app/gastos/financas-actions";
import { entradas, sugestoesEntrada } from "@/lib/financas";
import { lancamentos, limitesMes, mesValido } from "@/lib/gastos";
import { mesLongo, mesCurto, somaMes } from "@/lib/fatura";
import { moeda, dataBR, hoje } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function Entradas({ searchParams }: { searchParams: Promise<{ mes?: string; ok?: string; editar?: string }> }) {
  const u = await exigirUsuario("pessoal");
  const sp = await searchParams;
  const mes = mesValido(sp.mes);
  const lm = limitesMes(mes);
  const la = limitesMes(somaMes(mes, -1));
  const [lista, anteriores, gastos, descricoes] = await Promise.all([
    entradas(u.id, lm.de, lm.ate),
    entradas(u.id, la.de, la.ate),
    lancamentos(u.id, { de: lm.de, ate: lm.ate, origem: "pessoal" }),
    sugestoesEntrada(u.id),
  ]);
  const editando = sp.editar ? lista.find((e) => e.id === Number(sp.editar)) : undefined;
  const total = lista.reduce((a, e) => a + e.valor, 0);
  const totalAnt = anteriores.reduce((a, e) => a + e.valor, 0);
  const totalGastos = gastos.reduce((a, l) => a + l.valor, 0);
  const porTipo = new Map<string, number>();
  for (const e of lista) porTipo.set(e.categoria, (porTipo.get(e.categoria) ?? 0) + e.valor);

  return (
    <Shell ativo="gastos">
      <SubNav ativo="entradas" mes={mes} />
      {sp.ok && <p className="sucesso">Entrada salva.</p>}
      <div className="cabecalho">
        <div>
          <h1>Entradas de {mesLongo(mes)}</h1>
          <p className="muted">Salário, extras e tudo o que entra no seu bolso.</p>
        </div>
        <div className="nav-mes">
          <Link className="btn pequeno" href={`/gastos/entradas?mes=${somaMes(mes, -1)}`}>← {mesCurto(somaMes(mes, -1))}</Link>
          <Link className="btn pequeno" href={`/gastos/entradas?mes=${somaMes(mes, 1)}`}>{mesCurto(somaMes(mes, 1))} →</Link>
        </div>
      </div>

      <section className="cards cards3">
        <div className="kpi destaque">
          <span>Entrou no mês</span>
          <strong>{moeda(total)}</strong>
          <span className={`var ${total >= totalAnt ? "sobe" : "desce"}`}>{totalAnt ? `${total >= totalAnt ? "▲" : "▼"} ${Math.abs(Math.round(((total - totalAnt) / totalAnt) * 100))}% vs. ${mesCurto(somaMes(mes, -1))}` : "sem base anterior"}</span>
        </div>
        <div className="kpi">
          <span>Gastos do mês</span>
          <strong>{moeda(totalGastos)}</strong>
          <span className="var neutro"><Link href={`/gastos?mes=${mes}`} className="sublinhado">ver painel</Link></span>
        </div>
        <div className="kpi">
          <span>Saldo do mês</span>
          <strong className={total - totalGastos < 0 ? "neg" : "pos"}>{moeda(total - totalGastos)}</strong>
          <span className="var neutro">entradas − gastos</span>
        </div>
      </section>

      <section className="card">
        <h2>{editando ? "Editar entrada" : "Nova entrada"}</h2>
        <EntradaForm key={editando?.id ?? sp.ok ?? "nova"} entrada={editando} hoje={hoje()} descricoes={descricoes} />
        {editando && (
          <div className="acoes mt-p">
            <Link href={`/gastos/entradas?mes=${mes}`} className="btn">Cancelar</Link>
            <BotaoExcluir id={editando.id} acao={excluirEntrada} />
          </div>
        )}
      </section>

      <section className="card">
        <div className="card-topo">
          <h2>Entradas do mês</h2>
          {porTipo.size > 0 && <p className="muted pequeno-txt">{[...porTipo.entries()].sort((a, b) => b[1] - a[1]).map(([t, v]) => `${t} ${moeda(v)}`).join(" · ")}</p>}
        </div>
        {lista.length === 0 ? (
          <p className="vazio">Nenhuma entrada neste mês ainda. Registre aqui seu salário, extras e o que mais entrar.</p>
        ) : (
          <ul className="lista-gastos">
            {lista.map((e) => (
              <li key={e.id}>
                <Link href={`/gastos/entradas?mes=${mes}&editar=${e.id}`}>
                  <span className="lg-data">{dataBR(e.data).slice(0, 5)}</span>
                  <span className="lg-desc">
                    <b>{e.descricao}</b>
                    <small className="muted">{e.categoria}{e.observacao ? ` · ${e.observacao}` : ""}</small>
                  </span>
                  <span className="lg-valor pos">+ {moeda(e.valor)}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </Shell>
  );
}
