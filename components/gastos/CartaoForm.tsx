"use client";

import { useActionState } from "react";
import { salvarCartao } from "@/app/gastos/actions";
import type { Cartao } from "@/lib/gastos";

export default function CartaoForm({ cartao }: { cartao?: Cartao }) {
  const [estado, acao, enviando] = useActionState(salvarCartao, {});
  return (
    <form action={acao} className="form cartao-form">
      {cartao && <input type="hidden" name="id" value={cartao.id} />}
      <div className="grid-cartao">
        <label>
          Nome do cartão
          <input name="nome" defaultValue={cartao?.nome} placeholder="Ex.: Nubank, Inter" required />
        </label>
        <label>
          Dia do fechamento
          <input name="dia_fechamento" type="number" min={1} max={31} defaultValue={cartao?.dia_fechamento} placeholder="Ex.: 3" required />
        </label>
        <label>
          Dia do vencimento
          <input name="dia_vencimento" type="number" min={1} max={31} defaultValue={cartao?.dia_vencimento} placeholder="Ex.: 10" required />
        </label>
        <label>
          Limite <span className="muted">(opcional)</span>
          <input name="limite" inputMode="decimal" defaultValue={cartao?.limite ? cartao.limite.toFixed(2).replace(".", ",") : ""} placeholder="0,00" />
        </label>
      </div>
      {cartao && (
        <label className="check">
          <input type="checkbox" name="ativo" defaultChecked={cartao.ativo} /> Cartão em uso (desmarque para esconder dos lançamentos)
        </label>
      )}
      {estado?.erro && <p className="erro">{estado.erro}</p>}
      <div className="acoes">
        <button className="btn primario" disabled={enviando}>{enviando ? "Salvando..." : cartao ? "Salvar cartão" : "Adicionar cartão"}</button>
      </div>
    </form>
  );
}
