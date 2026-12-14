"use client";

import { useActionState, useRef } from "react";
import { criarItem } from "@/app/estoque/actions";

export function NovoItem() {
  const [estado, acao, enviando] = useActionState(criarItem, {});
  const ref = useRef<HTMLFormElement>(null);
  return (
    <form action={async (f) => { await acao(f); ref.current?.reset(); }} ref={ref} className="form">
      <label>
        Peça
        <input name="nome" placeholder="Ex.: SSD 480GB Kingston" required autoComplete="off" />
      </label>
      <div className="grid3 compacto">
        <label>
          Quantidade
          <input name="quantidade" type="number" min={0} inputMode="numeric" placeholder="0" />
        </label>
        <label>
          Custo un.
          <input name="custo" inputMode="decimal" placeholder="0,00" />
        </label>
        <label>
          Avisar com
          <input name="minimo" type="number" min={0} inputMode="numeric" placeholder="0" />
        </label>
      </div>
      {estado?.erro && <p className="erro">{estado.erro}</p>}
      {estado?.ok && <p className="sucesso">{estado.ok}</p>}
      <button className="btn primario" disabled={enviando}>{enviando ? "Salvando..." : "Cadastrar peça"}</button>
    </form>
  );
}
