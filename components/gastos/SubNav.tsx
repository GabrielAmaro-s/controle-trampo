import Link from "next/link";

const PESSOAL = [
  ["painel", "/gastos", "Painel"],
  ["lancamentos", "/gastos/lancamentos", "Gastos"],
  ["entradas", "/gastos/entradas", "Entradas"],
  ["reserva", "/gastos/reserva", "Reserva"],
  ["cartoes", "/gastos/cartoes", "Cartões e faturas"],
  ["relatorio", "/gastos/relatorio", "Relatório mensal"],
] as const;

const EMPRESA = [
  ["painel", "/suprimentos", "Painel"],
  ["lancamentos", "/suprimentos/lancamentos", "Compras"],
  ["cartoes", "/gastos/cartoes", "Cartões e faturas"],
] as const;

type Chave = "painel" | "lancamentos" | "entradas" | "reserva" | "cartoes" | "relatorio" | "novo";

export default function SubNav({ ativo, mes, modo = "pessoal" }: { ativo: Chave; mes?: string; modo?: "pessoal" | "empresa" }) {
  const itens = modo === "empresa" ? EMPRESA : PESSOAL;
  return (
    <nav className="subnav nao-imprimir">
      {itens.map(([k, href, nome]) => (
        <Link key={k} href={mes && k !== "cartoes" && k !== "reserva" ? `${href}?mes=${mes}` : href} className={ativo === k ? "ativo" : ""}>
          {nome}
        </Link>
      ))}
    </nav>
  );
}
