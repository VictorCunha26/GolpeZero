"use client";

import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { MAX_LINK, MAX_TEXT, validLink, type Mode } from "../lib/input";
import { responseSchema } from "../lib/schema";
import { demos } from "../lib/demo";
import Icon from "./Icon";
import Upload from "./Upload";
import Tutorial from "./Tutorial";
import { RecentSenders, SenderHistory } from "./SenderHistory";
import { recordSender } from "../lib/sender-history";
import { suspiciousSenders } from "../lib/sender-conversation";
import { NextSteps, RiskResult } from "./Result";

const modes = [
  { id: "message", label: "Mensagem" }, { id: "link", label: "Link" }, { id: "image", label: "Imagem" }
] as const;
type Result = ReturnType<typeof responseSchema.parse>;
type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

export default function App({ demoMode, production }: { demoMode: boolean; production: boolean }) {
  const [view, setView] = useState<"tutorial" | "analyze" | "history">("tutorial");
  const [menuOpen, setMenuOpen] = useState(false);
  const menuToggle = useRef<HTMLButtonElement>(null);
  const [privacyRequested, setPrivacyRequested] = useState(false);
  const privacyDetails = useRef<HTMLDetailsElement>(null);
  const [screen, setScreen] = useState(0);
  const [easy, setEasy] = useState(false);
  const [mode, setMode] = useState<Mode>("message");
  const [message, setMessage] = useState("");
  const [link, setLink] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [index, setIndex] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [anonymous, setAnonymous] = useState(false);
  const [historyNotice, setHistoryNotice] = useState("");
  const [retry, setRetry] = useState<{ demo?: string } | null>(null);
  const [offline, setOffline] = useState(false);
  const [install, setInstall] = useState<InstallEvent | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const analysisButton = useRef<HTMLButtonElement>(null);
  const cancellation = useRef<HTMLButtonElement>(null);
  const lastScreen = useRef(0);
  const request = useRef<AbortController | null>(null);

  useEffect(() => {
    try { setEasy(sessionStorage.getItem("golpezero-easy") === "true"); } catch {}
    try {
      if (localStorage.getItem("golpezero-tutorial-steps-done") === "true") setView("analyze");
    } catch {}
    const connection = () => setOffline(!navigator.onLine);
    const offer = (event: Event) => { event.preventDefault(); setInstall(event as InstallEvent); };
    const installed = () => setInstall(null);
    const abort = () => request.current?.abort();
    connection();
    window.addEventListener("online", connection);
    window.addEventListener("offline", connection);
    window.addEventListener("beforeinstallprompt", offer);
    window.addEventListener("appinstalled", installed);
    window.addEventListener("pagehide", abort);
    if (production && "serviceWorker" in navigator) void navigator.serviceWorker.register("/sw.js").catch(() => {});
    return () => {
      abort();
      window.removeEventListener("online", connection);
      window.removeEventListener("offline", connection);
      window.removeEventListener("beforeinstallprompt", offer);
      window.removeEventListener("appinstalled", installed);
      window.removeEventListener("pagehide", abort);
    };
  }, [production]);

  useEffect(() => {
    if (screen !== lastScreen.current) {
      heading.current?.focus();
      lastScreen.current = screen;
    }
  }, [screen]);

  useEffect(() => { if (busy) cancellation.current?.focus(); }, [busy]);

  useEffect(() => {
    if (!privacyRequested || !privacyDetails.current) return;
    privacyDetails.current.open = true;
    privacyDetails.current.querySelector("summary")?.focus();
    setPrivacyRequested(false);
  }, [privacyRequested]);

  function setTab(id: Mode) {
    setAnonymous(false);
    setMode(id);
    setError("");
    setRetry(null);
  }

  function tabKey(event: KeyboardEvent<HTMLButtonElement>, current: number) {
    const target = { ArrowRight: (current + 1) % 3, ArrowLeft: (current + 2) % 3, Home: 0, End: 2 }[event.key];
    if (target === undefined) return;
    event.preventDefault();
    const id = modes[target].id;
    setTab(id);
    document.getElementById(`tab-${id}`)?.focus();
  }

  function clear() {
    setAnonymous(false);
    if (mode === "message") setMessage("");
    if (mode === "link") setLink("");
    if (mode === "image") setFile(null);
    setError("");
    setRetry(null);
    const field = document.getElementById(mode === "image" ? "tab-image" : `field-${mode}`);
    field?.focus();
  }

  function restart() {
    setMessage(""); setLink(""); setFile(null); setMode("message"); setResult(null);
    setError(""); setHistoryNotice(""); setRetry(null); setIndex(0); setScreen(0);
  }

  function startApp() {
    try { localStorage.setItem("golpezero-tutorial-steps-done", "true"); } catch {}
    setScreen(0);
    setView("analyze");
  }

  function navigate(next: "tutorial" | "analyze" | "history") {
    setView(next);
    setMenuOpen(false);
    if (next === "analyze") setScreen(0);
  }

  async function submit(demo?: string) {
    if (request.current) return;
    setError("");
    setRetry(null);
    setHistoryNotice("");
    const value = mode === "image" ? file : (mode === "message" ? message : link).trim();
    if (!demo && (!value || (mode === "link" && typeof value === "string" && !validLink(value)))) {
      setError(mode === "image" ? "Escolha uma imagem primeiro." : mode === "link" ? "Cole um link completo que comece com https:// ou http://." : "Digite ou cole uma mensagem primeiro.");
      document.getElementById(`field-${mode}`)?.focus();
      return;
    }
    if (!demo && !demoMode && !anonymous) { setError("Confirme que você retirou os dados pessoais e confidenciais."); return; }
    const form = new FormData();
    form.set("mode", demo ? "demo" : mode);
    form.set("content", demo ?? value ?? "");
    const controller = new AbortController();
    request.current = controller;
    const timeout = AbortSignal.timeout(32_000);
    setBusy(true);
    try {
      let detected = 0;
      let repeated = 0;
      if (!demo && mode === "message" && typeof value === "string") {
        const candidates = suspiciousSenders(value);
        for (const item of candidates) {
          if (controller.signal.aborted) return;
          const entry = await recordSender(item.sender, item.date + "\n" + item.body.trim().replace(/\s+/g, " ")).catch(() => undefined);
          if (entry) {
            detected++;
            if (entry.count > 1) repeated++;
          }
        }
        if (detected) setHistoryNotice(repeated
          ? "Atenção. Um remetente suspeito apareceu mais de uma vez. Consulte o histórico."
          : "Registramos no histórico o remetente que apresentou sinais de suspeita.");
      }
      if (controller.signal.aborted) return;
      if (offline) { setError("Você está sem internet. Conecte-se para fazer uma análise."); return; }
      const response = await fetch("/api/analyze", { method: "POST", body: form, headers: anonymous ? { "X-Content-Anonymized": "true" } : undefined, signal: AbortSignal.any([controller.signal, timeout]), cache: "no-store" });
      const payload = await response.json().catch(() => null);
      if (controller.signal.aborted) return;
      if (!response.ok) {
        const fallback = response.status === 413 ? "Envie uma imagem de até 4 MB." : "Não conseguimos analisar agora. Tente novamente em instantes.";
        throw new Error(typeof payload?.error === "string" ? payload.error : fallback);
      }
      const parsed = responseSchema.safeParse(payload);
      if (!parsed.success || parsed.data.demo !== Boolean(demo)) throw new Error("Não recebemos uma resposta completa. Tente novamente.");
      if (controller.signal.aborted) return;
      setAnonymous(false);
      setResult(parsed.data);
      setMessage(""); setLink(""); setFile(null);
      setScreen(1);
    } catch (problem) {
      if (!controller.signal.aborted) {
        setError(timeout.aborted ? "A análise demorou mais que o esperado. Tente novamente." :
          problem instanceof TypeError ? "Não foi possível conectar. Confira sua internet e tente novamente." :
          problem instanceof Error ? problem.message : "Não conseguimos analisar agora.");
        setRetry({ demo });
        analysisButton.current?.focus();
      }
    } finally {
      if (request.current === controller) {
        request.current = null;
        setBusy(false);
      }
    }
  }

  function handleForm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void submit(retry?.demo);
  }

  function cancel() {
    request.current?.abort();
    request.current = null;
    setBusy(false);
    setError("Análise cancelada. Você pode ajustar o conteúdo e tentar de novo.");
    analysisButton.current?.focus();
  }

  return <div className={`site${easy ? " easy" : ""}${view === "tutorial" ? " tutorial-view" : ""}`}>
    <a className="skip" href="#main">Ir para o conteúdo</a>
    <header className="top">
      <div className="wrap flex items-center justify-between gap-3 top-inner">
        <button className="brand brand-button" type="button" onClick={startApp} aria-label="GolpeZero, ir para análise"><img src="/brand/shield.png" width="44" height="44" alt="" /><span>Golpe<span>Zero</span></span></button>
        <div className="top-actions">
          {view !== "tutorial" && <button ref={menuToggle} className="menu-toggle" type="button" aria-expanded={menuOpen} aria-controls="site-menu" onClick={() => setMenuOpen(open => !open)}>
            <span>Menu</span><span aria-hidden="true" className={menuOpen ? "menu-icon open" : "menu-icon"}><i /><i /><i /></span>
          </button>}
          <button className="mode-toggle" type="button" aria-label="Modo Assistivo" aria-pressed={easy} onClick={() => {
            const next = !easy;
            setEasy(next);
            setIndex(0);
            try { sessionStorage.setItem("golpezero-easy", String(next)); } catch {}
          }}><span aria-hidden="true" className="aa">Aa</span><span>Modo Assistivo</span><span aria-hidden="true" className="switch" /></button>
          {menuOpen && <nav className="site-menu" id="site-menu" aria-label="Navegação principal">
            <button type="button" onClick={() => navigate("analyze")}><Icon name="search" size={18} /> Analisar</button>
            <button type="button" onClick={() => navigate("history")}><Icon name="shield" size={18} /> Histórico de remetentes</button>
            <button type="button" onClick={() => navigate("tutorial")}><Icon name="shield" size={18} /> Ver tutorial</button>
            {install && <button type="button" onClick={async () => {
              try {
                await install.prompt();
                await install.userChoice;
              } finally {
                setInstall(null);
                setMenuOpen(false);
                menuToggle.current?.focus();
              }
            }}><Icon name="upload" size={18} /> Instalar GolpeZero</button>}
            <details id="privacidade" className="privacy menu-privacy" ref={privacyDetails}>
              <summary><Icon name="lock" size={18} /> Privacidade</summary>
              <p>Na análise real, enviamos o conteúdo que você escolheu ao Gemini, do Google, que processa a mensagem, o endereço ou a imagem. O histórico de remetentes guarda registros mascarados neste navegador. O histórico mostra os registros dos últimos 90 dias. A conclusão do tutorial fica salva no seu navegador. O Google pode usar o conteúdo enviado no plano gratuito para melhorar seus serviços. Cubra ou remova CPF, senhas, códigos e dados bancários antes de enviar.</p>
            </details>
          </nav>}
        </div>
      </div>
    </header>
    <main className="wrap main" id="main" tabIndex={-1}>
      {view === "tutorial" ? <Tutorial assistive={easy} onStart={startApp} /> : view === "history" ? <SenderHistory back={() => navigate("analyze")} /> : <>
      {offline && <p className="notice" role="status"><Icon name="alert" />Você está sem internet. Conecte-se para fazer uma análise.</p>}
      {historyNotice && <p className="notice" role="status"><Icon name="alert" />{historyNotice}</p>}
      <div className={screen === 0 ? "workspace analysis-home" : "workspace result-view"}>
      <div className={screen === 0 ? "flow card analysis-panel" : "flow"}>
          <h1 ref={heading} tabIndex={-1}>{screen === 0 ? "Analisar" : screen === 1 ? "Resultado" : "O que fazer agora?"}</h1>
          {screen === 0 && <>

            <form className="form-card" onSubmit={handleForm} noValidate aria-busy={busy}>
              <div className="privacy-warning" id="privacy-warning">
                <Icon name="lock" />
                <div>
                  <p><strong>Não envie dados pessoais</strong></p>
                  <p>{mode === "image"
                    ? "Cubra CPF, senhas, códigos e dados bancários antes de enviar o print."
                    : "Remova CPF, senhas, códigos e dados bancários antes de enviar."}</p>
                </div>
              </div>
              <fieldset disabled={busy} aria-describedby="privacy-warning">
                <legend className="sr-only">Tipo de conteúdo</legend>
                <div role="tablist" aria-label="Tipo de conteúdo" className="tabs">
                  {modes.map(({ id, label }, i) => <button key={id} id={`tab-${id}`} type="button" role="tab" aria-selected={mode === id} aria-controls={`panel-${id}`} tabIndex={mode === id ? 0 : -1} onKeyDown={event => tabKey(event, i)} onClick={() => setTab(id)}><Icon name={id} />{label}</button>)}
                </div>
                {modes.map(({ id }) => <div key={id} id={`panel-${id}`} role="tabpanel" aria-labelledby={`tab-${id}`} hidden={mode !== id}>
                  {mode === id && (id === "message" ? <>
                    <label className="sr-only" htmlFor="field-message">Cole ou digite a mensagem</label>
                    <textarea id="field-message" maxLength={MAX_TEXT} value={message} onChange={event => { setAnonymous(false); setMessage(event.target.value); setError(""); setRetry(null); }} placeholder="Cole a mensagem ou um trecho da conversa" />
                    {message.length >= MAX_TEXT - 500 && <p className="muted small">{message.length} de {MAX_TEXT} caracteres</p>}
                  </> : id === "link" ? <>
                    <label className="sr-only" htmlFor="field-link">Cole o link</label>
                    <input id="field-link" type="url" autoComplete="off" spellCheck={false} autoCapitalize="none" maxLength={MAX_LINK} aria-describedby="link-help" placeholder="Cole o link completo" value={link} onChange={event => { setAnonymous(false); setLink(event.target.value); setError(""); setRetry(null); }} />
                    <p className="muted small" id="link-help">O site não será aberto.</p>
                  </> : <Upload file={file} onFile={next => { setAnonymous(false); setFile(next); }} report={text => { setError(text); setRetry(null); }} />)}
                </div>)}
                {((mode === "message" && message) || (mode === "link" && link)) && <button type="button" className="text-button clear" onClick={clear}>Limpar {mode === "message" ? "mensagem" : "link"}</button>}
                {!demoMode && <label className="privacy-confirmation">
                  <input type="checkbox" checked={anonymous} onChange={event => setAnonymous(event.target.checked)} />
                  <span>Retirei os dados pessoais e confidenciais.</span>
                </label>}
              </fieldset>
              <div className="feedback" role="alert">{error}</div>
              <div>{busy && <p className="loading">Estamos analisando. Isso pode levar alguns segundos.</p>}</div>
              <button ref={analysisButton} aria-disabled={busy || offline} className="primary analyze-submit" type="submit"><Icon name="search" />{retry ? "Tentar novamente" : "Analisar possível golpe"}<Icon name="arrow" /></button>
              {busy && <button ref={cancellation} className="text-button center" type="button" onClick={cancel}>Cancelar análise</button>}
              {!demoMode && <p className="provider-note">O conteúdo será enviado ao Gemini, do Google para análise. <button type="button" onClick={() => { setMenuOpen(true); setPrivacyRequested(true); }}>Veja como seus dados são usados</button>.</p>}
            </form><div className="sr-only" role="status">{busy ? "Estamos analisando. Isso pode levar alguns segundos." : ""}</div>
          </>}
          {screen === 1 && result && <RiskResult data={result.analysis} demo={result.demo} easy={easy} guide={() => { setIndex(0); setScreen(2); }} restart={restart} />}
          {screen === 2 && result && <NextSteps data={result.analysis} demo={result.demo} easy={easy} index={index} setIndex={setIndex} back={() => setScreen(1)} restart={restart} />}
        </div>
        {screen === 0 && <div className="analysis-sidebar">
          {demoMode && <aside className="card examples-panel" aria-label="Exemplos de demonstração">
            <details className="demo" open>
              <summary>Experimentar exemplos</summary>
              <div className="support-body">
                <p className="muted small">Resultados de demonstração.</p>
              <ul className="example-list">
                {demos.map(demo => <li key={demo.id}>
                  <button className="example-option" type="button" disabled={busy || offline}
                    aria-labelledby={`example-name-${demo.id}`} aria-describedby={`example-sample-${demo.id}`}
                    onClick={() => void submit(demo.id)}>
                    <span className="example-option-title">
                      <strong id={`example-name-${demo.id}`}>{demo.label}</strong><Icon name="arrow" size={18} />
                    </span>
                    <span className="example-option-sample" id={`example-sample-${demo.id}`}>{demo.sample}</span>
                  </button>
                </li>)}
              </ul>
              </div>
            </details>
          </aside>}
          <RecentSenders open={() => navigate("history")} />
        </div>}
      </div>
      </>}
    </main>
  </div>;
}
