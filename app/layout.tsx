import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "myControl", template: "%s · myControl" },
  description: "Controle financeiro pessoal e profissional",
  applicationName: "myControl",
  appleWebApp: { title: "myControl", capable: true, statusBarStyle: "black-translucent" },
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#0f172a", viewportFit: "cover" };

/** Aplica o tema antes de pintar a tela (sem piscar claro): cookie "tema" = auto | claro | escuro. */
const SCRIPT_TEMA = `(function(){try{var d=document.documentElement,t=(document.cookie.match(/(?:^|; )tema=(\\w+)/)||[])[1]||"auto",m=matchMedia("(prefers-color-scheme: dark)");function a(){d.classList.toggle("escuro",t==="escuro"||(t==="auto"&&m.matches))}a();if(t==="auto"&&m.addEventListener)m.addEventListener("change",a)}catch(e){}})()`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: SCRIPT_TEMA }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
