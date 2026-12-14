"use client";

import { useActionState, useMemo, useState } from "react";
import { salvarOrcamento } from "@/app/orcamentos/actions";
import type { Orcamento } from "@/lib/orcamentos";

const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
function parse(v: string): number {
  let s = v.trim().replace(/[R$\s%]/g, "");
  if (!s) return 0;
  if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
  const n = Number(s);
  return Number.isFinite(n) ? n : 0;
}
const fmt = (n: number) => (Math.round(n * 100) / 100).toFixed(2).replace(".", ",");
const fmtPct = (n: number) => String(Math.round(n * 100) / 100).replace(".", ",");

export default function OrcamentoForm({ o, hoje, clientes, acrescimoPadrao }: { o?: Orcamento; hoje: string; clientes: string[]; acrescimoPadrao: number }) {
  const [estado, acao, enviando] = useActionState(salvarOrcamento, {});
  const [custo, setCusto] = useState(o ? fmt(o.custo_peca) : "");
  const [pct, setPct] = useState(o ? fmtPct(o.acrescimo_pct) : fmtPct(acrescimoPadrao));
  const [valorPeca, setValorPeca] = useState(o ? fmt(o.valor_peca) : "");
  const [mao, setMao] = useState(o ? fmt(o.valor_servico) : "");
  const total = useMemo(() => parse(valorPeca) + parse(mao), [valorPeca, mao]);
  const lucro = total - parse(custo);
  const recalcular = (c: string, p: string) => {
    const vc = parse(c);
    setValorPeca(vc ? fmt(vc * (1 + parse(p) / 100)) : "");
  };

  return (
    <form action={acao} className="card form">
      {o && <input type="hidden" name="id" value={o.id} />}
      <div className="grid2 data-cliente">
        <label>
          Data
          <input type="date" name="data" defaultValue={o?.data ?? hoje} required />
        </label>
        <label>
          Cliente
          <input name="cliente" list="orc-clientes" defaultValue={o?.cliente} placeholder="Nome do cliente" required autoComplete="off" />
        </label>
      </div>
      <div className="grid2">
        <label>
          O que vai ser feito
          <input name="descricao" defaultValue={o?.descricao} placeholder="Ex.: Troca da tela + limpeza" required autoComplete="off" />
        </label>
        <label>
          Equipamento <span className="muted">(opcional)</span>
          <input name="equipamento" defaultValue={o?.equipamento ?? ""} placeholder="Ex.: Notebook Acer Aspire 5" autoComplete="off" />
        </label>
      </div>
      <fieldset>
        <legend>Peça (opcional)</legend>
        <label>
          Qual peça
          <input name="peca" defaultValue={o?.peca ?? ""} placeholder="Ex.: Tela 15,6 LED slim" autoComplete="off" />
        </label>
        <div className="grid3 compacto">
          <label>
            Custo
            <input name="custo_peca" inputMode="decimal" placeholder="0,00" value={custo} onChange={(e) => { setCusto(e.target.value); recalcular(e.target.value, pct); }} />
          </label>
          <label>
            Acréscimo %
            <input name="acrescimo_pct" inputMode="decimal" placeholder="0" value={pct} onChange={(e) => { setPct(e.target.value); recalcular(custo, e.target.value); }} />
          </label>
          <label>
            Ao cliente
            <input name="valor_peca" inputMode="decimal" placeholder="0,00" value={valorPeca} onChange={(e) => setValorPeca(e.target.value)} />
          </label>
        </div>
      </fieldset>
      <div className="grid2 compacto">
        <label>
          Mão de obra
          <input name="valor_servico" inputMode="decimal" placeholder="0,00" value={mao} onChange={(e) => setMao(e.target.value)} />
        </label>
        <label>
          Válido por (dias)
          <input name="validade_dias" type="number" min={1} max={365} defaultValue={o?.validade_dias ?? 7} />
        </label>
      </div>
      <label>
        Observação <span className="muted">(vai no PDF)</span>
        <textarea name="observacao" rows={2} defaultValue={o?.observacao ?? ""} placeholder="Ex.: Prazo de 3 dias úteis após a aprovação" />
      </label>
      <div className="resumo">
        <div>
          <span>Total do orçamento</span>
          <strong>{brl.format(total)}</strong>
        </div>
        <div>
          <span>Lucro previsto</span>
          <strong className={lucro < 0 ? "neg" : "pos"}>{brl.format(lucro)}</strong>
        </div>
      </div>
      {estado?.erro && <p className="erro">{estado.erro}</p>}
      <div className="acoes">
        <button type="submit" className="btn primario" disabled={enviando}>{enviando ? "Salvando..." : o ? "Salvar alterações" : "Salvar orçamento"}</button>
      </div>
      <datalist id="orc-clientes">{clientes.map((c) => <option key={c} value={c} />)}</datalist>
    </form>
  );
}
