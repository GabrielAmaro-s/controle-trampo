/** Símbolo do myControl: um "m" cuja última perna vira uma seta de alta. */
export function Simbolo({ tamanho = 30, className }: { tamanho?: number; className?: string }) {
  return (
    <svg width={tamanho} height={tamanho} viewBox="0 0 64 64" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="mc-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#14b8a6" />
          <stop offset="1" stopColor="#0f5f58" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill="url(#mc-g)" />
      <path
        d="M15 46V27.5a6.5 6.5 0 0 1 13 0V46M28 27.5a6.5 6.5 0 0 1 13 0V33l9-12"
        fill="none"
        stroke="#fff"
        strokeWidth="5.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M43.5 19.5h7.5v7.5" fill="none" stroke="#fff" strokeWidth="5.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Nome escrito: "my" leve + "Control" forte. */
export function Marca({ tamanho = 30, escuro = true }: { tamanho?: number; escuro?: boolean }) {
  return (
    <span className={`marca-mc ${escuro ? "sobre-escuro" : "sobre-claro"}`} style={{ fontSize: tamanho * 0.62 }}>
      <Simbolo tamanho={tamanho} />
      <span className="mc-nome">
        <span className="mc-my">my</span>
        <span className="mc-control">Control</span>
      </span>
    </span>
  );
}
