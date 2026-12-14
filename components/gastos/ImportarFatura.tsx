"use client";

import { useActionState, useEffect, useMemo, useState } from "react";
import { analisarArquivo, importarLinhas, type Previa } from "@/app/gastos/importar/actions";

const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const dataBR = (iso: string) => iso.split("-").reverse().join("/");

export default function ImportarFatura({ cartoes, categorias }: { cartoes: { id: number; nome: string }[]; categorias: readonly string[] }) {
  const [previa, analisar, analisando] = useActionState(analisarArquivo, {} as Previa);
  const [res, importar, importando] = useActionState(importarLinhas, {});
  const [marcadas, setMarcadas] = useState<Set<number>>(new Set());
  const [cats, setCats] = useState<Record<number, string>>({});
  const [destino, setDestino] = useState("");

  useEffect(() => {
    setMarcadas(new Set((previa.linhas ?? []).filter((l) => l.marcar).map((l) => l.id)));
    setCats({});
    const fatura = previa.formato?.toLowerCase().includes("fatura");
    // fatura do Nubank → cartão com "nubank" no nome; senão o primeiro cartão
    const f = previa.formato?.toLowerCase() ?? "";
    const doBanco = cartoes.find((c) => c.nome.toLowerCase().split(/\s+/).some((p) => p.length >= 3 && f.includes(p)));
    const cartao = doBanco ?? cartoes[0];
    setDestino(fatura && cartao ? `cartao:${cartao.id}` : "auto");
  }, [previa, cartoes]);

  const escolhidas = useMemo(() => (previa.linhas ?? []).filter((l) => marcadas.has(l.id)), [previa, marcadas]);
  const total = escolhidas.reduce((a, l) => a + l.total, 0);
  const alternar = (id: number) =>
    setMarcadas((m) => {
      const n = new Set(m);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  return (
    <>
      <section className="card">
        <h2>1. Escolhe o arquivo</h2>
        <p className="muted">
          Aceita o CSV da fatura ou do extrato do Nubank, CSV de outros bancos (com colunas de data, descrição e valor) e OFX. No app ou site do banco, procura a opção de exportar a fatura ou o extrato em CSV ou OFX.
        </p>
        <form action={analisar} className="importar-arquivo">
          <input type="file" name="arquivo" accept=".csv,.ofx,.txt,text/csv,application/x-ofx" required />
          <button className="btn primario" disabled={analisando}>{analisando ? "Lendo..." : "Analisar"}</button>
        </form>
        {previa.erro && <p className="erro">{previa.erro}</p>}
      </section>

      {previa.linhas && (
        <section className="card">
          <div className="card-topo">
            <h2>2. Confere e importa</h2>
            <span className="muted">{previa.formato}</span>
          </div>
          <p className="muted">
            {previa.linhas.length} gasto{previa.linhas.length === 1 ? "" : "s"} no arquivo
            {previa.ignoradas ? ` · ${previa.ignoradas} crédito${previa.ignoradas === 1 ? "" : "s"}/pagamento${previa.ignoradas === 1 ? "" : "s"} ignorado${previa.ignoradas === 1 ? "" : "s"}` : ""}.
            Os que parecem já lançados (ex.: pelo iPhone) e parcelas de compras antigas vêm desmarcados.
          </p>
          <ul className="lista-import">
            {previa.linhas.map((l) => (
              <li key={l.id} className={marcadas.has(l.id) ? "" : "desmarcada"}>
                <label className="li-check">
                  <input type="checkbox" checked={marcadas.has(l.id)} onChange={() => alternar(l.id)} />
                  <span className="li-info">
                    <b>{l.descricao}</b>
                    <small className="muted">
                      {dataBR(l.data)}
                      {l.aviso && <span className="li-aviso"> · {l.aviso}</span>}
                    </small>
                  </span>
                  <span className="li-valor">{brl.format(l.total)}</span>
                </label>
                <select value={cats[l.id] ?? l.categoria} onChange={(e) => setCats((c) => ({ ...c, [l.id]: e.target.value }))} aria-label={`Categoria de ${l.descricao}`}>
                  {categorias.map((c) => <option key={c}>{c}</option>)}
                </select>
              </li>
            ))}
          </ul>
          <form action={importar} className="form importar-final">
            <input type="hidden" name="formato" value={previa.formato ?? ""} />
            <input
              type="hidden"
              name="linhas"
              value={JSON.stringify(escolhidas.map((l) => ({ data: l.data, descricao: l.descricao, total: l.total, parcelas: l.parcelas, categoria: cats[l.id] ?? l.categoria, forma: l.forma })))}
            />
            <label>
              Lançar como
              <select name="destino" value={destino} onChange={(e) => setDestino(e.target.value)}>
                <option value="auto">Pix/débito (conforme o extrato)</option>
                <option value="pix">Tudo Pix</option>
                <option value="debito">Tudo débito</option>
                <option value="dinheiro">Tudo dinheiro</option>
                {cartoes.map((c) => <option key={c.id} value={`cartao:${c.id}`}>Crédito: {c.nome}</option>)}
              </select>
            </label>
            {res.erro && <p className="erro">{res.erro}</p>}
            {res.ok && <p className="sucesso">{res.ok}</p>}
            <button className="btn primario" disabled={importando || !escolhidas.length}>
              {importando ? "Importando..." : `Importar ${escolhidas.length} (${brl.format(total)})`}
            </button>
          </form>
        </section>
      )}
    </>
  );
}
