"use client";

import Link from "next/link";
import { useActionState } from "react";
import { entrar } from "@/app/actions";
import { Marca } from "@/components/Logo";

export default function LoginForm({ cadastroAberto }: { cadastroAberto: boolean }) {
  const [estado, acao, enviando] = useActionState(entrar, {});
  return (
    <form action={acao} className="card">
      <div className="auth-marca"><Marca tamanho={44} escuro={false} /></div>
      <h1>Que bom ver você</h1>
      <p className="sub">Entre com seu e-mail e senha para continuar.</p>
      <label>
        E-mail
        <input
          name="email"
          key={estado?.email ?? ""}
          defaultValue={estado?.email}
          autoFocus={!estado?.email}
          required
          autoComplete="username"
          inputMode="email"
          autoCapitalize="none"
        />
      </label>
      <label>
        Senha
        <input type="password" name="senha" required autoFocus={!!estado?.email} autoComplete="current-password" />
      </label>
      {estado?.erro && <p className="erro">{estado.erro}</p>}
      <button className="btn primario" disabled={enviando}>{enviando ? "Entrando..." : "Entrar"}</button>
      {cadastroAberto && (
        <p className="rodape">
          Ainda não tem conta? <Link href="/cadastro">Crie a sua gratuitamente</Link>
        </p>
      )}
    </form>
  );
}
