"use client";

import Link from "next/link";
import { useActionState } from "react";
import { cadastrar } from "@/app/actions";
import EscolhaModulos from "@/components/EscolhaModulos";
import { Marca } from "@/components/Logo";

export default function CadastroForm() {
  const [estado, acao, enviando] = useActionState(cadastrar, {});
  return (
    <form action={acao} className="card largo">
      <div className="auth-marca"><Marca tamanho={44} escuro={false} /></div>
      <h1>Criar conta</h1>
      <EscolhaModulos inicial={(estado?.modulos as "pessoal" | "profissional" | "ambos") || "ambos"} key={`m${estado?.tentativa ?? 0}`} />
      <label>
        Nome <span className="muted">(opcional)</span>
        <input name="nome" autoComplete="name" defaultValue={estado?.nome} key={`n${estado?.tentativa ?? 0}`} />
      </label>
      <label>
        E-mail
        <input type="email" name="email" required autoComplete="email" autoCapitalize="none" defaultValue={estado?.email} key={`e${estado?.tentativa ?? 0}`} />
      </label>
      <div className="grid2">
        <label>
          Senha
          <input type="password" name="senha" required minLength={8} autoComplete="new-password" />
        </label>
        <label>
          Repetir senha
          <input type="password" name="confirmar" required minLength={8} autoComplete="new-password" />
        </label>
      </div>
      <p className="dica">Mínimo de 8 caracteres. Dá para mudar o que tu usa depois, em Minha conta.</p>
      {estado?.erro && <p className="erro">{estado.erro}</p>}
      <button className="btn primario" disabled={enviando}>{enviando ? "Criando..." : "Criar conta"}</button>
      <p className="rodape">
        Já tem conta? <Link href="/login">Entrar</Link>
      </p>
    </form>
  );
}
