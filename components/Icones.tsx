/** Ícones de traço simples (24x24, herdam a cor do texto). */
type P = { tamanho?: number };
const base = (t = 22) => ({ width: t, height: t, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.9, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true });

export const IcInicio = ({ tamanho }: P) => (
  <svg {...base(tamanho)}><path d="M3 10.5 12 3l9 7.5" /><path d="M5.5 9v11h13V9" /><path d="M10 20v-6h4v6" /></svg>
);
export const IcServicos = ({ tamanho }: P) => (
  <svg {...base(tamanho)}><path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3.5 17.5l3 3 5.8-5.8a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.5-.5-.5-2.5z" /></svg>
);
export const IcRelatorios = ({ tamanho }: P) => (
  <svg {...base(tamanho)}><path d="M4 20V10" /><path d="M10 20V4" /><path d="M16 20v-7" /><path d="M21 20H3" /></svg>
);
export const IcSuprimentos = ({ tamanho }: P) => (
  <svg {...base(tamanho)}><path d="M3.5 7.5 12 3l8.5 4.5v9L12 21l-8.5-4.5z" /><path d="M3.5 7.5 12 12l8.5-4.5" /><path d="M12 12v9" /></svg>
);
export const IcCarteira = ({ tamanho }: P) => (
  <svg {...base(tamanho)}><path d="M4 7h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h11v3" /><path d="M16 13.5h.01" /></svg>
);
export const IcLista = ({ tamanho }: P) => (
  <svg {...base(tamanho)}><path d="M9 6h11" /><path d="M9 12h11" /><path d="M9 18h11" /><path d="M4.5 6h.01" /><path d="M4.5 12h.01" /><path d="M4.5 18h.01" /></svg>
);
export const IcCofre = ({ tamanho }: P) => (
  <svg {...base(tamanho)}><rect x="3" y="4" width="18" height="15" rx="2" /><circle cx="12" cy="11.5" r="3" /><path d="M12 8.5v-1" /><path d="M6 19v1.5" /><path d="M18 19v1.5" /></svg>
);
export const IcMais = ({ tamanho }: P) => (
  <svg {...base(tamanho)}><path d="M4 6h16" /><path d="M4 12h16" /><path d="M4 18h16" /></svg>
);
export const IcCartao = ({ tamanho }: P) => (
  <svg {...base(tamanho)}><rect x="2.5" y="5" width="19" height="14" rx="2" /><path d="M2.5 10h19" /><path d="M6 15h4" /></svg>
);
export const IcEntrada = ({ tamanho }: P) => (
  <svg {...base(tamanho)}><path d="M12 19V5" /><path d="m6 11 6-6 6 6" /></svg>
);
export const IcDoc = ({ tamanho }: P) => (
  <svg {...base(tamanho)}><path d="M14 3H6v18h12V7z" /><path d="M14 3v4h4" /><path d="M9 12h6" /><path d="M9 16h6" /></svg>
);
export const IcUsuario = ({ tamanho }: P) => (
  <svg {...base(tamanho)}><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></svg>
);
export const IcSair = ({ tamanho }: P) => (
  <svg {...base(tamanho)}><path d="M15 4h4v16h-4" /><path d="M10 8l-4 4 4 4" /><path d="M6 12h10" /></svg>
);
export const IcFechar = ({ tamanho }: P) => (
  <svg {...base(tamanho)}><path d="M6 6l12 12" /><path d="M18 6 6 18" /></svg>
);
export const IcMaisSimbolo = ({ tamanho }: P) => (
  <svg {...base(tamanho)} strokeWidth={2.4}><path d="M12 5v14" /><path d="M5 12h14" /></svg>
);
export const IcClientes = ({ tamanho }: P) => (
  <svg {...base(tamanho)}><circle cx="9" cy="8" r="3.2" /><path d="M3 20c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5" /><path d="M15.5 4.8a3.2 3.2 0 0 1 0 6.4" /><path d="M17.5 14.8c2.1.6 3.5 2.5 3.5 5.2" /></svg>
);
