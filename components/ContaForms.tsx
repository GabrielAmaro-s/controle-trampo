"use client";

import { useActionState } from "react";
import { salvarPerfil, alterarSenha, alterarModulos, salvarDadosRecibo, salvarAssinaturaRecibo } from "@/app/conta/actions";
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
          <input type="email" name="email" defaultValue={email.includes("@") ? email : ""} placeholder={email.includes("@") ? "" : "seu@email.com"} required autoComplete="email" />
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
      <p className="dica">Trocar não apaga nada: o que você já lançou só fica escondido e volta se você ativar de novo.</p>
      <Msg e={e} />
      <div className="acoes"><button className="btn primario" disabled={env}>Salvar escolha</button></div>
    </form>
  );
}

export function ReciboConfigForm({ d }: { d: { titulo: string; nome: string; documento: string; telefone: string; email: string; endereco: string; cidade: string; garantia_dias: number; garantia_texto: string; pix?: string } }) {
  const [e, acao, env] = useActionState(salvarDadosRecibo, {});
  return (
    <form action={acao} className="form">
      <label>
        Título do recibo <span className="muted">(o texto grande no canto do recibo)</span>
        <input name="titulo" defaultValue={d.titulo} maxLength={40} placeholder="Vazio = RECIBO (pago) ou COMPROVANTE (a receber)" />
      </label>
      <div className="grid2">
        <label>
          Nome no recibo
          <input name="nome" defaultValue={d.nome} placeholder="Ex.: Gabriel Amaro Informática" required />
        </label>
        <label>
          CPF ou CNPJ <span className="muted">(opcional)</span>
          <input name="documento" defaultValue={d.documento} inputMode="numeric" placeholder="000.000.000-00" />
        </label>
      </div>
      <div className="grid3">
        <label>
          Telefone / WhatsApp
          <input name="telefone" defaultValue={d.telefone} inputMode="tel" placeholder="(53) 90000-0000" />
        </label>
        <label>
          E-mail de contato
          <input name="email" type="email" defaultValue={d.email} placeholder="Opcional" />
        </label>
        <label>
          Cidade
          <input name="cidade" defaultValue={d.cidade} placeholder="Ex.: Pelotas/RS" />
        </label>
      </div>
      <label>
        Endereço <span className="muted">(opcional)</span>
        <input name="endereco" defaultValue={d.endereco} placeholder="Rua, número, bairro" />
      </label>
      <label>
        Chave Pix <span className="muted">(opcional, para cobrar com QR Code)</span>
        <input name="pix" defaultValue={d.pix ?? ""} placeholder="CPF, CNPJ, e-mail, telefone (+55...) ou chave aleatória" autoComplete="off" />
      </label>
      <div className="grid-garantia">
        <label>
          Dias de garantia
          <input name="garantia_dias" type="number" min={0} max={3650} defaultValue={d.garantia_dias} />
        </label>
        <label>
          Texto da garantia
          <textarea name="garantia_texto" rows={3} defaultValue={d.garantia_texto} />
        </label>
      </div>
      <p className="dica">Coloque 0 dias para o recibo sair sem garantia.</p>
      <Msg e={e} />
      <div className="acoes"><button className="btn primario" disabled={env}>Salvar dados do recibo</button></div>
    </form>
  );
}

export function AssinaturaForm({ atual }: { atual: string }) {
  const [e, acao, env] = useActionState(salvarAssinaturaRecibo, {});
  return (
    <form action={acao} className="form">
      {atual ? (
        <div className="assinatura-previa">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={atual} alt="Sua assinatura" />
        </div>
      ) : (
        <p className="muted">Nenhuma assinatura ainda. O recibo sai com a linha para assinar à mão.</p>
      )}
      <label>
        {atual ? "Trocar assinatura" : "Foto ou imagem da assinatura"}
        <input type="file" name="arquivo" accept="image/png,image/jpeg,image/webp,image/heic" />
      </label>
      <p className="dica">Assine numa folha branca com caneta escura e tire a foto de perto, só da assinatura. O fundo some sozinho.</p>
      <Msg e={e} />
      <div className="acoes">
        <button className="btn primario" disabled={env}>{env ? "Salvando..." : "Salvar assinatura"}</button>
        {atual ? (
          <button className="btn" name="remover" value="1" disabled={env}>
            Remover
          </button>
        ) : null}
      </div>
    </form>
  );
}
