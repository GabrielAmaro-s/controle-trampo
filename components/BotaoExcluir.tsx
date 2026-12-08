"use client";

import { useState } from "react";
import { excluirServico } from "@/app/actions";

export default function BotaoExcluir({ id, acao = excluirServico }: { id: number; acao?: (form: FormData) => Promise<void> }) {
  const [confirmar, setConfirmar] = useState(false);
  if (!confirmar)
    return (
      <button type="button" className="btn perigo-leve" onClick={() => setConfirmar(true)}>
        Excluir
      </button>
    );
  return (
    <form action={acao} className="confirmar">
      <input type="hidden" name="id" value={id} />
      <span>Excluir mesmo?</span>
      <button className="btn perigo">Sim, excluir</button>
      <button type="button" className="btn" onClick={() => setConfirmar(false)}>Cancelar</button>
    </form>
  );
}
