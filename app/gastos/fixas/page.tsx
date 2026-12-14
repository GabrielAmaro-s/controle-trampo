import Shell from "@/components/Shell";
import SubNav from "@/components/gastos/SubNav";
import ContaFixaForm from "@/components/gastos/ContaFixaForm";
import ContasDoMes from "@/components/gastos/ContasDoMes";
import { exigirUsuario } from "@/lib/auth";
import { listarContas, gerarContasVencidas } from "@/lib/contas-fixas";
import { listarCartoes } from "@/lib/gastos";
import { CATEGORIAS, FORMAS, nomeForma } from "@/lib/fatura";
import { moeda } from "@/lib/format";
import { desativarConta } from "./actions";

export const dynamic = "force-dynamic";

export default async function ContasFixas() {
  const u = await exigirUsuario("pessoal");
  await gerarContasVencidas(u.id);
  const [contas, cartoes] = await Promise.all([listarContas(u.id), listarCartoes(u.id, true)]);
  const total = contas.reduce((a, c) => a + c.valor, 0);
  const formas = FORMAS.filter((f) => f.id !== "outro");

  return (
    <Shell ativo="gastos">
      <SubNav ativo="fixas" />
      <div className="cabecalho">
        <div>
          <h1>Contas fixas e assinaturas</h1>
          <p className="muted">{contas.length} conta{contas.length === 1 ? "" : "s"} · {moeda(total)} por mês</p>
        </div>
      </div>
      <ContasDoMes uid={u.id} />
      <section className="card">
        <h2>Suas contas</h2>
        {contas.length === 0 ? (
          <p className="vazio">Nenhuma conta fixa ainda. Cadastre abaixo luz, água, internet, aluguel, academia, streaming...</p>
        ) : (
          <ul className="lista-fixas">
            {contas.map((c) => (
              <li key={c.id}>
                <details>
                  <summary>
                    <span className="lf-dia">dia {c.dia}</span>
                    <span className="lf-info">
                      <b>{c.descricao}</b>
                      <small className="muted">
                        {c.categoria} · {c.cartao ? `Crédito ${c.cartao}` : nomeForma(c.forma)} · {c.automatico ? "lança sozinha" : "confirmo o valor"}
                      </small>
                    </span>
                    <span className="lf-valor">{moeda(c.valor)}</span>
                  </summary>
                  <ContaFixaForm c={c} categorias={CATEGORIAS} formas={formas} cartoes={cartoes} />
                  <form action={desativarConta}>
                    <input type="hidden" name="id" value={c.id} />
                    <button className="link-mini">Cancelei esta conta</button>
                  </form>
                </details>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section className="card">
        <h2>Nova conta fixa</h2>
        <ContaFixaForm categorias={CATEGORIAS} formas={formas} cartoes={cartoes} />
      </section>
    </Shell>
  );
}
