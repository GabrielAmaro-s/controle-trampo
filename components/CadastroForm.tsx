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
      <h1>Crie sua conta</h1>
      <p className="sub">Leva menos de um minuto. Depois é só começar a organizar tudo.</p>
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
      <p className="dica">Use pelo menos 8 caracteres. Você pode mudar o que usa quando quiser, em Minha conta.</p>
      {estado?.erro && <p className="erro">{estado.erro}</p>}
      <button className="btn primario" disabled={enviando}>{enviando ? "Criando sua conta..." : "Criar minha conta"}</button>
      <p className="rodape">
        Já tem uma conta? <Link href="/login">Entre aqui</Link>
      </p>
    </form>
  );
}
