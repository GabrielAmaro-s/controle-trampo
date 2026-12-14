"use client";

import { useActionState, useState } from "react";
import { salvarEntrada } from "@/app/gastos/financas-actions";
import { CATEGORIAS_ENTRADA } from "@/lib/fatura";
import type { Entrada } from "@/lib/financas";

export default function EntradaForm({ entrada, hoje, descricoes }: { entrada?: Entrada; hoje: string; descricoes: string[] }) {
  const [estado, acao, enviando] = useActionState(salvarEntrada, {});
  const [categoria, setCategoria] = useState(entrada?.categoria ?? "Salário");
  return (
    <form action={acao} className="form entrada-form">
      {entrada && <input type="hidden" name="id" value={entrada.id} />}
      <div className="grid3">
        <label>
          Valor
          <input name="valor" inputMode="decimal" placeholder="0,00" defaultValue={entrada ? entrada.valor.toFixed(2).replace(".", ",") : ""} required className="valor-grande" />
        </label>
        <label>
          Descrição
          <input name="descricao" list="lista-desc-entradas" defaultValue={entrada?.descricao} placeholder="Ex.: Salário dezembro" required autoComplete="off" />
        </label>
        <label>
          Data
          <input type="date" name="data" defaultValue={entrada?.data ?? hoje} required />
        </label>
      </div>
      <div className="campo">
        <span className="rotulo">Tipo</span>
        <div className="chips-escolha">
          {CATEGORIAS_ENTRADA.map((c) => (
            <button type="button" key={c} className={`chip ${categoria === c ? "ativo" : ""}`} onClick={() => setCategoria(c)}>{c}</button>
          ))}
        </div>
        <input type="hidden" name="categoria" value={categoria} />
        {categoria === "Retirada do trampo" && (
          <p className="dica">Use quando você tirar dinheiro da empresa para você. Aqui ele conta como entrada pessoal; o lucro da empresa não muda.</p>
        )}
      </div>
      <label>
        Observação
        <input name="observacao" defaultValue={entrada?.observacao ?? ""} placeholder="Opcional" />
      </label>
      {estado?.erro && <p className="erro">{estado.erro}</p>}
      <div className="acoes">
        <button className="btn primario" disabled={enviando}>{enviando ? "Salvando..." : entrada ? "Salvar alterações" : "Adicionar entrada"}</button>
      </div>
      <datalist id="lista-desc-entradas">{descricoes.map((d) => <option key={d} value={d} />)}</datalist>
    </form>
  );
}
