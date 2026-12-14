"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";

const PESSOAL = [
  ["painel", "/gastos", "Painel"],
  ["lancamentos", "/gastos/lancamentos", "Gastos"],
  ["entradas", "/gastos/entradas", "Entradas"],
  ["limites", "/gastos/limites", "Limites"],
  ["reserva", "/gastos/reserva", "Reserva"],
  ["cartoes", "/gastos/cartoes", "Cartões e faturas"],
  ["relatorio", "/gastos/relatorio", "Relatório mensal"],
] as const;

const EMPRESA = [
  ["painel", "/suprimentos", "Painel"],
  ["lancamentos", "/suprimentos/lancamentos", "Compras"],
  ["cartoes", "/gastos/cartoes", "Cartões e faturas"],
] as const;

type Chave = "painel" | "lancamentos" | "limites" | "entradas" | "reserva" | "cartoes" | "relatorio" | "novo";

export default function SubNav({ ativo, mes, modo = "pessoal" }: { ativo: Chave; mes?: string; modo?: "pessoal" | "empresa" }) {
  const itens = modo === "empresa" ? EMPRESA : PESSOAL;
  const ref = useRef<HTMLElement>(null);
  // no celular a barra rola de lado: traz a aba ativa para a vista
  useEffect(() => {
    const nav = ref.current, at = nav?.querySelector<HTMLElement>("a.ativo");
    if (nav && at) nav.scrollLeft = at.offsetLeft - (nav.clientWidth - at.offsetWidth) / 2;
  }, [ativo]);
  return (
    <nav className="subnav nao-imprimir" ref={ref}>
      {itens.map(([k, href, nome]) => (
        <Link key={k} href={mes && k !== "cartoes" && k !== "reserva" && k !== "limites" ? `${href}?mes=${mes}` : href} className={ativo === k ? "ativo" : ""}>
          {nome}
        </Link>
      ))}
    </nav>
  );
}
