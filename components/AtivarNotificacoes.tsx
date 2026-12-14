"use client";

import { useEffect, useState } from "react";
import { chavePublica, inscrever, desinscrever, testar } from "@/app/conta/push-actions";

const paraBytes = (b64: string) => {
  const pad = "=".repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
};

type Estado = "carregando" | "sem-suporte" | "instalar" | "bloqueado" | "desligado" | "ligado";

export default function AtivarNotificacoes() {
  const [estado, setEstado] = useState<Estado>("carregando");
  const [msg, setMsg] = useState("");
  const [ocupado, setOcupado] = useState(false);

  useEffect(() => {
    (async () => {
      const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
      const instalado = window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
      if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
        setEstado(ios && !instalado ? "instalar" : "sem-suporte");
        return;
      }
      if (Notification.permission === "denied") return setEstado("bloqueado");
      const reg = await navigator.serviceWorker.getRegistration("/sw.js");
      const sub = await reg?.pushManager.getSubscription();
      setEstado(sub ? "ligado" : "desligado");
    })().catch(() => setEstado("sem-suporte"));
  }, []);

  async function ligar() {
    setOcupado(true);
    setMsg("");
    try {
      const perm = await Notification.requestPermission();
      if (perm !== "granted") {
        setEstado(perm === "denied" ? "bloqueado" : "desligado");
        return;
      }
      const reg = await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: paraBytes(await chavePublica()) });
      const j = sub.toJSON() as { endpoint: string; keys: { p256dh: string; auth: string } };
      const r = await inscrever(j, /iphone/i.test(navigator.userAgent) ? "iPhone" : /android/i.test(navigator.userAgent) ? "Android" : "Computador");
      if (!r.ok) throw new Error("inscrição recusada");
      setEstado("ligado");
      await testar();
      setMsg("Pronto! Mandei uma notificação de teste.");
    } catch (e) {
      setMsg(`Não deu certo: ${(e as Error).message}`);
    } finally {
      setOcupado(false);
    }
  }

  async function desligar() {
    setOcupado(true);
    const reg = await navigator.serviceWorker.getRegistration("/sw.js");
    const sub = await reg?.pushManager.getSubscription();
    if (sub) {
      await desinscrever(sub.endpoint);
      await sub.unsubscribe();
    }
    setEstado("desligado");
    setOcupado(false);
  }

  return (
    <section className="card notificacoes" id="notificacoes">
      <h2>Notificações</h2>
      <p className="muted">
        Avisos no celular: fatura que fecha amanhã, fatura vencendo (2 dias antes e no dia), conta fixa para confirmar vencendo amanhã, limite de categoria chegando em 80% ou estourado, resumo dos gastos no domingo e, para o trabalho, serviços a receber há mais de 15 dias (segunda-feira).
      </p>
      {estado === "instalar" && (
        <p className="aviso">
          No iPhone as notificações só funcionam com o myControl <b>na tela de início</b>: no Safari, toque em Compartilhar → Adicionar à Tela de Início, abra por lá e volte aqui.
        </p>
      )}
      {estado === "sem-suporte" && <p className="aviso">Este navegador não aceita notificações. No iPhone, precisa do iOS 16.4 ou mais novo e do app na tela de início.</p>}
      {estado === "bloqueado" && <p className="aviso">As notificações foram bloqueadas. Libere em Ajustes → Notificações → myControl e volte aqui.</p>}
      <div className="acoes">
        {estado === "desligado" && <button className="btn primario" onClick={ligar} disabled={ocupado}>{ocupado ? "Ligando..." : "Ativar notificações neste aparelho"}</button>}
        {estado === "ligado" && (
          <>
            <span className="tag ok">Ligadas neste aparelho</span>
            <button className="btn" onClick={async () => setMsg((await testar()) ? "Teste enviado." : "Não achei este aparelho; desliga e liga de novo.")} disabled={ocupado}>Mandar teste</button>
            <button className="btn" onClick={desligar} disabled={ocupado}>Desligar</button>
          </>
        )}
      </div>
      {msg && <p className="muted">{msg}</p>}
    </section>
  );
}
