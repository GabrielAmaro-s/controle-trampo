"use client";

import { useActionState, useMemo, useRef, useState } from "react";
import { documentoCliente } from "@/lib/cpf";
import { ETAPAS } from "@/lib/status";
import { salvarServico } from "@/app/actions";
import type { Servico } from "@/lib/db";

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

type Props = {
  servico?: Servico;
  hoje: string;
  clientes: string[];
  descricoes: string[];
  acrescimoPadrao: number;
  telefones?: Record<string, string>;
  cpfs?: Record<string, string>;
  estoque?: { id: number; nome: string; quantidade: number; custo_medio: number }[];
};

export default function ServicoForm({ servico, hoje, clientes, descricoes, acrescimoPadrao, telefones = {}, cpfs = {}, estoque = [] }: Props) {
  const pecaRef = useRef<HTMLInputElement>(null);
  const [estado, acao, enviando] = useActionState(salvarServico, {});
  const [fone, setFone] = useState(servico?.telefone ?? "");
  const [cpf, setCpf] = useState(servico?.cpf ?? "");
  const [custo, setCusto] = useState(servico ? fmt(servico.custo_peca) : "");
  const [pct, setPct] = useState(servico ? fmtPct(servico.acrescimo_pct) : fmtPct(acrescimoPadrao));
  const [valorPeca, setValorPeca] = useState(servico ? fmt(servico.valor_peca) : "");
  const [servicoValor, setServicoValor] = useState(servico ? fmt(servico.valor_servico) : "");
  const [outros, setOutros] = useState(servico && servico.outros_custos ? fmt(servico.outros_custos) : "");

  const atualizarPeloCusto = (c: string, p: string) => {
    const vc = parse(c);
    setValorPeca(vc ? fmt(vc * (1 + parse(p) / 100)) : "");
  };

  const resumo = useMemo(() => {
    const vp = parse(valorPeca);
    const vs = parse(servicoValor);
    const custoTotal = parse(custo) + parse(outros);
    const total = vp + vs;
    return { total, lucro: total - custoTotal, ganhoPeca: vp - parse(custo) };
  }, [valorPeca, servicoValor, custo, outros]);

  return (
    <form action={acao} className="card form">
      {servico && <input type="hidden" name="id" value={servico.id} />}

      <div className="grid2 data-cliente">
        <label>
          Data
          <input type="date" name="data" defaultValue={servico?.data ?? hoje} required />
        </label>
        <label>
          Cliente
          <input
            name="cliente"
            list="lista-clientes"
            defaultValue={servico?.cliente}
            placeholder="Nome do cliente"
            required
            autoComplete="off"
            onChange={(e) => {
              const t = telefones[e.target.value.trim().toLowerCase()];
              if (t && !fone) setFone(t);
              const d = cpfs[e.target.value.trim().toLowerCase()];
              if (d && !cpf) setCpf(d);
            }}
          />
        </label>
        <label>
          WhatsApp do cliente <span className="muted">(opcional)</span>
          <input name="telefone" type="tel" inputMode="tel" value={fone} onChange={(e) => setFone(e.target.value)} placeholder="(53) 99999-9999" autoComplete="off" />
        </label>
        <label>
          CPF do cliente <span className="muted">(opcional, sai no recibo)</span>
          <input
            name="cpf"
            inputMode="numeric"
            value={cpf}
            onChange={(e) => {
              setCpf(e.target.value);
              const r = documentoCliente(e.target.value);
              e.target.setCustomValidity("erro" in r ? r.erro : "");
            }}
            onBlur={(e) => {
              const r = documentoCliente(e.target.value);
              if ("ok" in r && r.ok) setCpf(r.ok);
            }}
            placeholder="000.000.000-00"
            maxLength={18}
            autoComplete="off"
          />
        </label>
      </div>

      <label className="campo-etapa">
        Situação
        <select name="status" defaultValue={servico?.status ?? "entregue"}>
          {ETAPAS.map((e) => (
            <option key={e.id} value={e.id}>{e.nome}</option>
          ))}
        </select>
      </label>

      <div className="grid2">
        <label>
          Serviço realizado
          <input name="descricao" list="lista-descricoes" defaultValue={servico?.descricao} placeholder="Ex.: Formatação + troca de SSD" required autoComplete="off" />
        </label>
        <label>
          Equipamento <span className="muted">(opcional)</span>
          <input name="equipamento" defaultValue={servico?.equipamento ?? ""} placeholder="Ex.: Notebook Dell Inspiron 15" autoComplete="off" />
        </label>
      </div>

      <fieldset>
        <legend>Peça (opcional)</legend>
        {!servico && estoque.length > 0 && (
          <label>
            Do estoque <span className="muted">(dá baixa de 1 unidade ao salvar)</span>
            <select
              name="estoque_item"
              defaultValue=""
              onChange={(e) => {
                const it = estoque.find((i) => i.id === Number(e.target.value));
                if (!it) return;
                if (pecaRef.current) pecaRef.current.value = it.nome;
                const c = fmt(it.custo_medio);
                setCusto(c);
                atualizarPeloCusto(c, pct);
              }}
            >
              <option value="">Não usar peça do estoque</option>
              {estoque.map((i) => (
                <option key={i.id} value={i.id} disabled={i.quantidade <= 0}>
                  {i.nome} · {i.quantidade} em estoque · custo {brl.format(i.custo_medio)}
                </option>
              ))}
            </select>
          </label>
        )}
        <label>
          Qual peça
          <input ref={pecaRef} name="peca" defaultValue={servico?.peca ?? ""} placeholder="Ex.: SSD 480GB Kingston" />
        </label>
        <div className="grid3 compacto">
          <label>
            Custo <span className="muted so-desktop">(quanto paguei)</span>
            <input
              name="custo_peca"
              inputMode="decimal"
              placeholder="0,00"
              value={custo}
              onChange={(e) => {
                setCusto(e.target.value);
                atualizarPeloCusto(e.target.value, pct);
              }}
            />
          </label>
          <label>
            Acréscimo %
            <input
              name="acrescimo_pct"
              inputMode="decimal"
              placeholder="0"
              value={pct}
              onChange={(e) => {
                setPct(e.target.value);
                atualizarPeloCusto(custo, e.target.value);
              }}
            />
          </label>
          <label>
            Ao cliente
            <input
              name="valor_peca"
              inputMode="decimal"
              placeholder="0,00"
              value={valorPeca}
              onChange={(e) => {
                setValorPeca(e.target.value);
                const c = parse(custo);
                if (c > 0) setPct(fmtPct((parse(e.target.value) / c - 1) * 100));
              }}
            />
          </label>
        </div>
        <p className="dica">
          Preencha o custo e a porcentagem que o valor sai sozinho. Se mudar o valor final, a porcentagem se ajusta.
          {parse(custo) > 0 && (
            <>
              {" "}Ganho na peça: <b className={resumo.ganhoPeca < 0 ? "neg" : "pos"}>{brl.format(resumo.ganhoPeca)}</b>
            </>
          )}
        </p>
      </fieldset>

      <div className="grid2 compacto">
        <label>
          Mão de obra
          <input name="valor_servico" inputMode="decimal" placeholder="0,00" value={servicoValor} onChange={(e) => setServicoValor(e.target.value)} />
        </label>
        <label>
          Outros gastos <span className="muted so-desktop">(deslocamento, material...)</span>
          <input name="outros_custos" inputMode="decimal" placeholder="0,00" value={outros} onChange={(e) => setOutros(e.target.value)} />
        </label>
      </div>

      <label>
        Observação
        <textarea name="observacao" rows={2} defaultValue={servico?.observacao ?? ""} placeholder="Opcional" />
      </label>

      <label className="check">
        <input type="checkbox" name="pago" defaultChecked={servico ? servico.pago : true} />
        Cliente já pagou
      </label>

      <div className="resumo">
        <div>
          <span>Total cobrado</span>
          <strong>{brl.format(resumo.total)}</strong>
        </div>
        <div>
          <span>Lucro</span>
          <strong className={resumo.lucro < 0 ? "neg" : "pos"}>{brl.format(resumo.lucro)}</strong>
        </div>
      </div>

      {estado?.erro && <p className="erro">{estado.erro}</p>}

      <div className="acoes">
        <button type="submit" className="btn primario" disabled={enviando}>
          {enviando ? "Salvando..." : servico ? "Salvar alterações" : "Salvar serviço"}
        </button>
        {!servico && (
          <button type="submit" name="continuar" value="recibo" className="btn" disabled={enviando}>
            Salvar e emitir recibo
          </button>
        )}
        {!servico && (
          <button type="submit" name="continuar" value="1" className="btn" disabled={enviando}>
            Salvar e cadastrar outro
          </button>
        )}
      </div>

      <datalist id="lista-clientes">{clientes.map((c) => <option key={c} value={c} />)}</datalist>
      <datalist id="lista-descricoes">{descricoes.map((d) => <option key={d} value={d} />)}</datalist>
    </form>
  );
}
