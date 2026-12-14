"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { sair } from "@/app/actions";
import {
  IcInicio, IcServicos, IcRelatorios, IcSuprimentos, IcCarteira, IcLista, IcCofre, IcMais, IcCartao, IcClientes,
  IcEntrada, IcDoc, IcUsuario, IcSair, IcFechar, IcMaisSimbolo,
} from "@/components/Icones";

type Item = { href: string; nome: string; Icone: (p: { tamanho?: number }) => React.ReactNode; exato?: boolean };

function montar(pes: boolean, pro: boolean) {
  const abas: Item[] = [];
  const mais: Item[] = [];
  const criar: { href: string; nome: string }[] = [];
  if (pro && pes) {
    abas.push({ href: "/", nome: "Início", Icone: IcInicio, exato: true }, { href: "/servicos", nome: "Serviços", Icone: IcServicos });
    abas.push({ href: "/gastos", nome: "Finanças", Icone: IcCarteira });
    mais.push(
      { href: "/relatorios", nome: "Relatórios", Icone: IcRelatorios },
      { href: "/orcamentos", nome: "Orçamentos", Icone: IcDoc },
      { href: "/clientes", nome: "Clientes", Icone: IcClientes },
      { href: "/suprimentos", nome: "Suprimentos", Icone: IcSuprimentos },
      { href: "/estoque", nome: "Estoque de peças", Icone: IcSuprimentos },
      { href: "/gastos/cartoes", nome: "Cartões e faturas", Icone: IcCartao },
      { href: "/gastos/reserva", nome: "Reserva", Icone: IcCofre },
      { href: "/gastos/entradas", nome: "Entradas", Icone: IcEntrada },
      { href: "/gastos/relatorio", nome: "Relatório mensal", Icone: IcDoc },
    );
    criar.push({ href: "/servicos/novo", nome: "Serviço" }, { href: "/gastos/novo", nome: "Gasto" }, { href: "/suprimentos/novo", nome: "Suprimento" });
  } else if (pro) {
    abas.push({ href: "/", nome: "Início", Icone: IcInicio, exato: true }, { href: "/servicos", nome: "Serviços", Icone: IcServicos });
    abas.push({ href: "/relatorios", nome: "Relatórios", Icone: IcRelatorios });
    mais.push({ href: "/orcamentos", nome: "Orçamentos", Icone: IcDoc }, { href: "/clientes", nome: "Clientes", Icone: IcClientes }, { href: "/suprimentos", nome: "Suprimentos", Icone: IcSuprimentos }, { href: "/estoque", nome: "Estoque de peças", Icone: IcSuprimentos }, { href: "/gastos/cartoes", nome: "Cartões e faturas", Icone: IcCartao });
    criar.push({ href: "/servicos/novo", nome: "Serviço" }, { href: "/suprimentos/novo", nome: "Suprimento" });
  } else {
    abas.push({ href: "/gastos", nome: "Painel", Icone: IcInicio, exato: true }, { href: "/gastos/lancamentos", nome: "Gastos", Icone: IcLista });
    abas.push({ href: "/gastos/reserva", nome: "Reserva", Icone: IcCofre });
    mais.push(
      { href: "/gastos/entradas", nome: "Entradas", Icone: IcEntrada },
      { href: "/gastos/cartoes", nome: "Cartões e faturas", Icone: IcCartao },
      { href: "/gastos/relatorio", nome: "Relatório mensal", Icone: IcDoc },
    );
    criar.push({ href: "/gastos/novo", nome: "Gasto" });
  }
  mais.push({ href: "/conta", nome: "Minha conta", Icone: IcUsuario });
  return { abas, mais, criar };
}

const ativo = (path: string, it: Item) => (it.exato ? path === it.href : path === it.href || path.startsWith(it.href + "/"));

export default function BarraMobile({ pes, pro }: { pes: boolean; pro: boolean }) {
  const path = usePathname();
  const [aberto, setAberto] = useState(false);
  const { abas, mais, criar } = montar(pes, pro);

  useEffect(() => setAberto(false), [path]);
  useEffect(() => {
    document.body.style.overflow = aberto ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [aberto]);

  // botão + conforme a área em que a pessoa está
  const novo =
    path.startsWith("/suprimentos") && pro ? "/suprimentos/novo"
    : path.startsWith("/gastos") && pes ? "/gastos/novo"
    : pro ? "/servicos/novo" : "/gastos/novo";

  // a aba de finanças não acende quando a página é um item do "Mais"
  const noMais = mais.some((m) => ativo(path, m));
  const [a1, a2, a3] = abas;
  const Aba = ({ it }: { it: Item }) => (
    <Link href={it.href} className={`bm-item ${ativo(path, it) && !(noMais && it.href === "/gastos") ? "ativo" : ""}`}>
      <it.Icone />
      <span>{it.nome}</span>
    </Link>
  );

  return (
    <>
      <nav className="barra-mobile" aria-label="Navegação principal">
        <Aba it={a1} />
        <Aba it={a2} />
        <Link href={novo} className="bm-mais-novo" aria-label="Novo lançamento">
          <IcMaisSimbolo tamanho={26} />
        </Link>
        <Aba it={a3} />
        <button type="button" className={`bm-item ${noMais || aberto ? "ativo" : ""}`} onClick={() => setAberto(true)} aria-expanded={aberto}>
          <IcMais />
          <span>Mais</span>
        </button>
      </nav>

      {aberto && (
        <div className="folha-fundo" onClick={() => setAberto(false)}>
          <div className="folha" role="dialog" aria-label="Mais opções" onClick={(e) => e.stopPropagation()}>
            <div className="folha-topo">
              <span className="folha-alca" />
              <button type="button" className="folha-fechar" onClick={() => setAberto(false)} aria-label="Fechar">
                <IcFechar />
              </button>
            </div>
            {criar.length > 1 && (
              <div className="folha-criar">
                {criar.map((c) => (
                  <Link key={c.href} href={c.href} className="btn">
                    + {c.nome}
                  </Link>
                ))}
              </div>
            )}
            <ul className="folha-lista">
              {mais.map((m) => (
                <li key={m.href}>
                  <Link href={m.href} className={ativo(path, m) ? "ativo" : ""}>
                    <m.Icone />
                    <span>{m.nome}</span>
                  </Link>
                </li>
              ))}
              <li>
                <form action={sair}>
                  <button className="folha-sair">
                    <IcSair />
                    <span>Sair</span>
                  </button>
                </form>
              </li>
            </ul>
          </div>
        </div>
      )}
    </>
  );
}
