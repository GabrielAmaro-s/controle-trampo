import Link from "next/link";

const ITENS = [
  ["painel", "/gastos", "Painel"],
  ["lancamentos", "/gastos/lancamentos", "Lançamentos"],
  ["cartoes", "/gastos/cartoes", "Cartões e faturas"],
  ["relatorio", "/gastos/relatorio", "Relatório mensal"],
] as const;

export default function SubNav({ ativo, mes }: { ativo: (typeof ITENS)[number][0] | "novo"; mes?: string }) {
  return (
    <nav className="subnav nao-imprimir">
      {ITENS.map(([k, href, nome]) => (
        <Link key={k} href={mes && k !== "cartoes" ? `${href}?mes=${mes}` : href} className={ativo === k ? "ativo" : ""}>
          {nome}
        </Link>
      ))}
    </nav>
  );
}
