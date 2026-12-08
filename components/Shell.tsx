import Link from "next/link";
import { sair } from "@/app/actions";

type Aba = "inicio" | "servicos" | "relatorios" | "novo" | "gastos";

export default function Shell({ ativo, children }: { ativo: Aba; children: React.ReactNode }) {
  const emGastos = ativo === "gastos";
  const novoHref = emGastos ? "/gastos/novo" : "/servicos/novo";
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
            {item("/gastos", "gastos", "Gastos pessoais")}
          </nav>
          <div className="topo-dir">
            <Link href={novoHref} className="btn primario pequeno">
              {emGastos ? "+ Novo gasto" : "+ Novo serviço"}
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
        <Link href={novoHref} className={`mais ${ativo === "novo" ? "ativo" : ""}`} aria-label={emGastos ? "Novo gasto" : "Novo serviço"}>+</Link>
        {item("/relatorios", "relatorios", "Relatórios")}
        {item("/gastos", "gastos", "Gastos")}
      </nav>
    </>
  );
}
