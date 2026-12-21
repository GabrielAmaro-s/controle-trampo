import Shell from "@/components/Shell";
import AtivarNotificacoes from "@/components/AtivarNotificacoes";
import EscolhaTema from "@/components/EscolhaTema";
import { PerfilForm, SenhaForm, ModulosForm, ReciboConfigForm, AssinaturaForm } from "@/components/ContaForms";
import { dadosEmissor } from "@/lib/recibo";
import { usaProfissional } from "@/lib/jwt";
import { alternarCadastro, sairDeTodos } from "@/app/conta/actions";
import { exigirUsuario } from "@/lib/auth";
import { sql } from "@/lib/db";
import { dataBR } from "@/lib/format";

export const dynamic = "force-dynamic";

const NOMES = { pessoal: "Pessoal", profissional: "Profissional", ambos: "Os dois" } as const;

export default async function Conta({ searchParams }: { searchParams: Promise<{ ok?: string }> }) {
  const u = await exigirUsuario();
  const { ok } = await searchParams;
  const admin = u.admin
    ? await Promise.all([
        sql<{ valor: string }>(`SELECT valor\nFROM app_config\nWHERE chave = 'cadastro_aberto'`),
        sql<{ email: string; nome: string | null; modulos: keyof typeof NOMES; criado: string }>(
          `SELECT email,\n       nome,\n       modulos,\n       TO_CHAR(criado_em, 'YYYY-MM-DD') AS criado\nFROM usuarios\nORDER BY id`,
        ),
      ])
    : null;
  const aberto = admin?.[0][0]?.valor === "1";
  const emissor = usaProfissional(u.modulos) ? await dadosEmissor(u.id, u.nome) : null;

  return (
    <Shell ativo="conta">
      {ok === "modulos" && <p className="sucesso">Pronto! O menu já mostra o que você escolheu.</p>}
      {ok === "sessoes" && <p className="sucesso">Todos os outros aparelhos foram desconectados.</p>}
      <div className="cabecalho">
        <div>
          <h1>Minha conta</h1>
          <p className="muted">{u.email} · usando: {NOMES[u.modulos]}</p>
        </div>
      </div>

      {!u.email.includes("@") && (
        <p className="aviso">Você ainda entra com o usuário <b>{u.email}</b>. Cadastre seu e-mail abaixo para entrar com ele daqui pra frente.</p>
      )}

      <AtivarNotificacoes />
      <EscolhaTema />

      <section className="card">
        <h2>O que você usa</h2>
        <ModulosForm atual={u.modulos} />
      </section>

      {emissor && (
        <section className="card" id="recibo">
          <h2>Dados do recibo</h2>
          <p className="muted mb">O que aparece no cabeçalho dos recibos e na garantia.</p>
          <ReciboConfigForm d={emissor} />
        </section>
      )}

      {emissor && (
        <section className="card" id="assinatura">
          <h2>Assinatura no recibo</h2>
          <p className="muted mb">Sai em cima do seu nome, no fim do recibo.</p>
          <AssinaturaForm atual={emissor.assinatura} />
        </section>
      )}

      <section className="card">
        <h2>Dados</h2>
        <PerfilForm nome={u.nome} email={u.email} />
      </section>

      <section className="card">
        <h2>Senha</h2>
        <SenhaForm />
      </section>

      <section className="card">
        <h2>Sessões</h2>
        <p className="muted">O login dura 30 dias em cada aparelho. Se você entrou em algum aparelho que não é seu, desconecte todos os outros.</p>
        <form action={sairDeTodos}>
          <button className="btn">Sair de todos os outros aparelhos</button>
        </form>
      </section>

      {admin && (
        <section className="card">
          <div className="card-topo">
            <h2>Administração</h2>
            <form action={alternarCadastro}>
              <button className={`btn ${aberto ? "perigo-leve" : "primario"}`}>{aberto ? "Fechar cadastros" : "Abrir cadastros"}</button>
            </form>
          </div>
          <p className="muted">
            Cadastro de novas contas: <b className={aberto ? "pos" : ""}>{aberto ? "aberto" : "fechado"}</b>.
            {aberto ? " Qualquer pessoa com o link /cadastro pode criar conta." : " Abra quando quiser liberar para alguém e feche depois."}
          </p>
          <table className="tabela simples">
            <thead><tr><th>Conta</th><th>Usa</th><th className="num">Desde</th></tr></thead>
            <tbody>
              {admin[1].map((x) => (
                <tr key={x.email}><td>{x.nome ? `${x.nome} · ` : ""}{x.email}</td><td>{NOMES[x.modulos]}</td><td className="num muted">{dataBR(x.criado)}</td></tr>
              ))}
            </tbody>
          </table>
          <p className="dica">Cada conta só enxerga os próprios dados.</p>
        </section>
      )}
      <section className="card" id="backup">
        <h2>Backup</h2>
        <p className="muted mb">Baixe tudo o que você lançou numa planilha do Excel (uma aba para cada parte: serviços, gastos, entradas, reserva...). Ela também abre no Google Planilhas e no Numbers.</p>
        <a href="/api/backup" className="btn">⬇ Baixar backup (Excel)</a>
      </section>
    </Shell>
  );
}
