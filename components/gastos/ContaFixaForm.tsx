"use client";

import { useActionState, useState } from "react";
import { salvarConta } from "@/app/gastos/fixas/actions";
import type { ContaFixa } from "@/lib/contas-fixas";

type Props = { c?: ContaFixa; categorias: readonly string[]; formas: readonly { id: string; nome: string }[]; cartoes: { id: number; nome: string }[] };

export default function ContaFixaForm({ c, categorias, formas, cartoes }: Props) {
  const [estado, acao, enviando] = useActionState(salvarConta, {});
  const [forma, setForma] = useState(c?.forma ?? (c?.cartao_id ? "credito" : "pix"));
  return (
    <form action={acao} className="form">
      {c && <input type="hidden" name="id" value={c.id} />}
      <div className="grid2">
        <label>
          Conta
          <input name="descricao" defaultValue={c?.descricao} placeholder="Ex.: Luz, Internet, Netflix, Academia" required autoComplete="off" />
        </label>
        <label>
          Categoria
          <select name="categoria" defaultValue={c?.categoria ?? "Contas da casa"}>
            {categorias.map((k) => <option key={k}>{k}</option>)}
          </select>
        </label>
      </div>
      <div className="grid3 compacto">
        <label>
          Valor
          <input name="valor" inputMode="decimal" defaultValue={c ? String(c.valor).replace(".", ",") : ""} placeholder="0,00" required />
        </label>
        <label>
          Vence dia
          <input name="dia" type="number" min={1} max={31} defaultValue={c?.dia} placeholder="10" required />
        </label>
        <label>
          Paga com
          <select name="forma" value={forma} onChange={(e) => setForma(e.target.value)}>
            {formas.map((f) => <option key={f.id} value={f.id}>{f.nome}</option>)}
          </select>
        </label>
      </div>
      {forma === "credito" && (
        <label>
          Cartão
          <select name="cartao_id" defaultValue={c?.cartao_id ?? ""}>
            <option value="">Escolher...</option>
            {cartoes.map((k) => <option key={k.id} value={k.id}>{k.nome}</option>)}
          </select>
        </label>
      )}
      <label className="check">
        <input type="checkbox" name="automatico" defaultChecked={c ? c.automatico : true} />
        Lançar sozinho no dia do vencimento <span className="muted">(desmarque para contas de valor variável, como luz: aí você confirma o valor)</span>
      </label>
      {estado?.erro && <p className="erro">{estado.erro}</p>}
      {estado?.ok && <p className="sucesso">{estado.ok}</p>}
      <button className="btn primario" disabled={enviando}>{enviando ? "Salvando..." : c ? "Salvar" : "Cadastrar conta"}</button>
    </form>
  );
}
