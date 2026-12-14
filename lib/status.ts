/** Etapas de um serviço na bancada, na ordem em que acontecem. */
export const ETAPAS = [
  { id: "recebido", nome: "Recebido", curto: "Recebido", cliente: "Recebemos teu equipamento" },
  { id: "analise", nome: "Em análise", curto: "Análise", cliente: "Estamos analisando o problema" },
  { id: "aguardando", nome: "Aguardando peça", curto: "Aguard. peça", cliente: "Aguardando a chegada da peça" },
  { id: "pronto", nome: "Pronto para retirar", curto: "Pronto", cliente: "Pronto! Já pode retirar" },
  { id: "entregue", nome: "Entregue", curto: "Entregue", cliente: "Entregue ao cliente" },
] as const;

export type Etapa = (typeof ETAPAS)[number]["id"];
export const ETAPA_IDS = ETAPAS.map((e) => e.id) as Etapa[];
export const etapa = (id: string) => ETAPAS.find((e) => e.id === id) ?? ETAPAS[ETAPAS.length - 1];
export const etapaValida = (v: unknown): Etapa | null => (ETAPA_IDS.includes(v as Etapa) ? (v as Etapa) : null);
