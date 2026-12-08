"use client";

import { useActionState } from "react";
import { salvarPerfil, alterarSenha, alterarModulos } from "@/app/conta/actions";
import EscolhaModulos from "@/components/EscolhaModulos";
import type { Modulos } from "@/lib/jwt";

function Msg({ e }: { e: { erro?: string; ok?: string } }) {
  if (e?.erro) return <p className="erro">{e.erro}</p>;
  if (e?.ok) return <p className="pos pequeno-txt">{e.ok}</p>;
  return null;
}

export function PerfilForm({ nome, email }: { nome: string | null; email: string }) {
  const [e, acao, env] = useActionState(salvarPerfil, {});
  return (
    <form action={acao} className="form">
      <div className="grid2">
        <label>
          Nome
          <input name="nome" defaultValue={nome ?? ""} autoComplete="name" />
        </label>
        <label>
          E-mail (usado para entrar)
          <input type="email" name="email" defaultValue={email.includes("@") ? email : ""} placeholder={email.includes("@") ? "" : "teu@email.com"} required autoComplete="email" />
        </label>
      </div>
      <Msg e={e} />
      <div className="acoes"><button className="btn" disabled={env}>Salvar dados</button></div>
    </form>
  );
}

export function SenhaForm() {
  const [e, acao, env] = useActionState(alterarSenha, {});
  return (
    <form action={acao} className="form">
      <div className="grid3">
        <label>
          Senha atual
          <input type="password" name="atual" required autoComplete="current-password" />
        </label>
        <label>
          Nova senha
          <input type="password" name="nova" required minLength={8} autoComplete="new-password" />
        </label>
        <label>
          Repetir nova
          <input type="password" name="confirmar" required minLength={8} autoComplete="new-password" />
        </label>
      </div>
      <Msg e={e} />
      <div className="acoes"><button className="btn" disabled={env}>Alterar senha</button></div>
    </form>
  );
}

export function ModulosForm({ atual }: { atual: Modulos }) {
  const [e, acao, env] = useActionState(alterarModulos, {});
  return (
    <form action={acao} className="form">
      <EscolhaModulos inicial={atual} />
      <p className="dica">Trocar não apaga nada: o que tu já lançou só fica escondido e volta se tu ativar de novo.</p>
      <Msg e={e} />
      <div className="acoes"><button className="btn primario" disabled={env}>Salvar escolha</button></div>
    </form>
  );
}
