import Link from "next/link";
import { sair } from "@/app/actions";

type Aba = "inicio" | "servicos" | "relatorios" | "novo" | "gastos" | "suprimentos";

export default function Shell({ ativo, children }: { ativo: Aba; children: React.ReactNode }) {
  const novo =
    ativo === "gastos"
      ? { href: "/gastos/novo", texto: "+ Novo gasto" }
      : ativo === "suprimentos"
        ? { href: "/suprimentos/novo", texto: "+ Novo suprimento" }
        : { href: "/servicos/novo", texto: "+ Novo serviço" };
  const item = (href: string, chave: Aba, texto: string) => (
    <Link href={href} className={ativo === chave ? "ativo" : ""}>
      {texto}
    </Link>
  );
  return (
    <>
      <header className="topo">
        <div className="topo-in">
          <Link href="/" className="marca">
            <span className="logo">⚙</span> Controle de Serviços
          </Link>
          <nav>
            {item("/", "inicio", "Início")}
            {item("/servicos", "servicos", "Serviços")}
            {item("/relatorios", "relatorios", "Relatórios")}
            {item("/suprimentos", "suprimentos", "Suprimentos")}
            {item("/gastos", "gastos", "Gastos pessoais")}
          </nav>
          <div className="topo-dir">
            <Link href={novo.href} className="btn primario pequeno">
              {novo.texto}
            </Link>
            <form action={sair}>
              <button className="link-sair" title="Sair">Sair</button>
            </form>
          </div>
          <form action={sair} className="sair-mobile">
            <button className="link-sair">Sair</button>
          </form>
        </div>
      </header>
      <main className="conteudo">{children}</main>
      <nav className="barra-mobile">
        {item("/", "inicio", "Início")}
        {item("/servicos", "servicos", "Serviços")}
        {item("/relatorios", "relatorios", "Relatórios")}
        <Link href={novo.href} className={`mais ${ativo === "novo" ? "ativo" : ""}`} aria-label={novo.texto.slice(2)}>+</Link>
        {item("/suprimentos", "suprimentos", "Suprimentos")}
        {item("/gastos", "gastos", "Gastos")}
      </nav>
    </>
  );
}
