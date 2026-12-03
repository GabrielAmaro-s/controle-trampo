import Link from "next/link";
import { sair } from "@/app/actions";

export default function Shell({ ativo, children }: { ativo: "inicio" | "servicos" | "relatorios" | "novo"; children: React.ReactNode }) {
  const item = (href: string, chave: string, texto: string) => (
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
          </nav>
          <div className="topo-dir">
            <Link href="/servicos/novo" className="btn primario pequeno">+ Novo serviço</Link>
            <form action={sair}>
              <button className="link-sair" title="Sair">Sair</button>
            </form>
          </div>
        </div>
      </header>
      <main className="conteudo">{children}</main>
      <nav className="barra-mobile">
        {item("/", "inicio", "Início")}
        {item("/servicos", "servicos", "Serviços")}
        <Link href="/servicos/novo" className={`mais ${ativo === "novo" ? "ativo" : ""}`}>+</Link>
        {item("/relatorios", "relatorios", "Relatórios")}
        <form action={sair}><button>Sair</button></form>
      </nav>
    </>
  );
}
