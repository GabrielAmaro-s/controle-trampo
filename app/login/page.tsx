"use client";

import { useActionState } from "react";
import { entrar } from "@/app/actions";

export default function Login() {
  const [estado, acao, enviando] = useActionState(entrar, {});
  return (
    <main className="login">
      <form action={acao} className="card">
        <div className="logo grande">⚙</div>
        <h1>Controle de Serviços</h1>
        <label>
          Usuário
          <input name="usuario" key={estado?.usuario ?? ""} defaultValue={estado?.usuario} autoFocus={!estado?.usuario} required autoComplete="username" autoCapitalize="none" />
        </label>
        <label>
          Senha
          <input type="password" name="senha" required autoFocus={!!estado?.usuario} autoComplete="current-password" />
        </label>
        {estado?.erro && <p className="erro">{estado.erro}</p>}
        <button className="btn primario" disabled={enviando}>{enviando ? "Entrando..." : "Entrar"}</button>
      </form>
    </main>
  );
}
