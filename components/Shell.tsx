import Link from "next/link";
import { sair } from "@/app/actions";
import { Marca } from "@/components/Logo";
import BarraMobile from "@/components/BarraMobile";
import { IcUsuario } from "@/components/Icones";
import { usuarioAtual } from "@/lib/auth";
import { usaPessoal, usaProfissional, inicioDe } from "@/lib/jwt";

type Aba = "inicio" | "servicos" | "orcamentos" | "clientes" | "estoque" | "relatorios" | "novo" | "gastos" | "suprimentos" | "conta";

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

  return (
    <>
      <header className="topo">
        <div className="topo-in">
          <Link href={u ? inicioDe(u.modulos) : "/"} className="marca">
            <Marca tamanho={30} />
          </Link>
          <nav>
            {pro && item("/", "inicio", "Início")}
            {pro && item("/servicos", "servicos", "Serviços")}
            {pro && item("/orcamentos", "orcamentos", "Orçamentos")}
            {pro && item("/clientes", "clientes", "Clientes")}
            {pro && item("/relatorios", "relatorios", "Relatórios")}
            {pro && item("/suprimentos", "suprimentos", "Suprimentos")}
            {pro && item("/estoque", "estoque", "Estoque")}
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
          <Link href="/conta" className="conta-mobile" aria-label="Minha conta"><IcUsuario tamanho={24} /></Link>
        </div>
      </header>
      <main className="conteudo">{children}</main>
      <BarraMobile pes={pes} pro={pro} />
    </>
  );
}
