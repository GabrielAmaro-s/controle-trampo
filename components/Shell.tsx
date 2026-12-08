import Link from "next/link";
import { sair } from "@/app/actions";
import { usuarioAtual } from "@/lib/auth";
import { usaPessoal, usaProfissional, inicioDe } from "@/lib/jwt";

type Aba = "inicio" | "servicos" | "relatorios" | "novo" | "gastos" | "suprimentos" | "conta";

export default async function Shell({ ativo, children }: { ativo: Aba; children: React.ReactNode }) {
  const u = await usuarioAtual();
  const pes = u ? usaPessoal(u.modulos) : false;
  const pro = u ? usaProfissional(u.modulos) : false;

  const novo =
    ativo === "gastos" || (!pro && pes)
      ? { href: "/gastos/novo", texto: "+ Novo gasto" }
      : ativo === "suprimentos"
        ? { href: "/suprimentos/novo", texto: "+ Novo suprimento" }
        : { href: "/servicos/novo", texto: "+ Novo serviço" };

  const item = (href: string, chave: Aba, texto: string) => (
    <Link href={href} className={ativo === chave ? "ativo" : ""}>
      {texto}
    </Link>
  );
  const marca = pro && !pes ? "Controle de Serviços" : pes && !pro ? "Minhas Finanças" : "Controle de Serviços";

  return (
    <>
      <header className="topo">
        <div className="topo-in">
          <Link href={u ? inicioDe(u.modulos) : "/"} className="marca">
            <span className="logo">⚙</span> {marca}
          </Link>
          <nav>
            {pro && item("/", "inicio", "Início")}
            {pro && item("/servicos", "servicos", "Serviços")}
            {pro && item("/relatorios", "relatorios", "Relatórios")}
            {pro && item("/suprimentos", "suprimentos", "Suprimentos")}
            {pes && item("/gastos", "gastos", pro ? "Gastos pessoais" : "Painel")}
          </nav>
          <div className="topo-dir">
            <Link href={novo.href} className="btn primario pequeno">
              {novo.texto}
            </Link>
            <Link href="/conta" className={`link-conta ${ativo === "conta" ? "ativo" : ""}`} title={u?.email}>
              Minha conta
            </Link>
            <form action={sair}>
              <button className="link-sair" title="Sair">Sair</button>
            </form>
          </div>
          <Link href="/conta" className="conta-mobile" aria-label="Minha conta">Conta</Link>
        </div>
      </header>
      <main className="conteudo">{children}</main>
      <nav className="barra-mobile">
        {pro && item("/", "inicio", "Início")}
        {pro && item("/servicos", "servicos", "Serviços")}
        {pro && item("/relatorios", "relatorios", "Relatórios")}
        <Link href={novo.href} className={`mais ${ativo === "novo" ? "ativo" : ""}`} aria-label={novo.texto.slice(2)}>+</Link>
        {pro && item("/suprimentos", "suprimentos", "Suprimentos")}
        {pes && item("/gastos", "gastos", pro ? "Gastos" : "Painel")}
        {pes && !pro && item("/gastos/lancamentos", "novo", "Lançamentos")}
        {pes && !pro && item("/gastos/reserva", "novo", "Reserva")}
      </nav>
    </>
  );
}
