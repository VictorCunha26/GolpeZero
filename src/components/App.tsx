"use client";

import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { MAX_LINK, MAX_TEXT, validLink, type Mode } from "../lib/input";
import { responseSchema } from "../lib/schema";
import { demos } from "../lib/demo";
import Icon from "./Icon";
import Upload from "./Upload";
import Tutorial from "./Tutorial";
import Chat from "./Chat";
import Rescue from "./Rescue";
import { NextSteps, RiskResult } from "./Result";

const modes = [
  { id: "message", label: "Mensagem" }, { id: "link", label: "Link" }, { id: "image", label: "Imagem" }
] as const;
const stages = ["Analisar", "Entender o resultado", "O que fazer agora"];
type Result = ReturnType<typeof responseSchema.parse>;
type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

export default function App({ demoMode, production }: { demoMode: boolean; production: boolean }) {
  const [view, setView] = useState<"tutorial" | "analyze" | "chat" | "rescue">("tutorial");
  const [menuOpen, setMenuOpen] = useState(false);
  const [screen, setScreen] = useState(0);
  const [easy, setEasy] = useState(false);
  const [mode, setMode] = useState<Mode>("message");
  const [message, setMessage] = useState("");
  const [link, setLink] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [index, setIndex] = useState(0);
  const [anonymous, setAnonymous] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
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
    if (mode === "message") setMessage("");
    if (mode === "link") setLink("");
    if (mode === "image") setFile(null);
    setError("");
    setRetry(null);
    const field = document.getElementById(mode === "image" ? "tab-image" : `field-${mode}`);
    field?.focus();
  }

  function restart() {
    setAnonymous(false); setMessage(""); setLink(""); setFile(null); setMode("message"); setResult(null);
    setError(""); setRetry(null); setIndex(0); setScreen(0);
  }

  function startApp() {
    try { localStorage.setItem("golpezero-tutorial-steps-done", "true"); } catch {}
    setScreen(0);
    setView("analyze");
  }

  function navigate(next: "tutorial" | "analyze" | "chat" | "rescue") {
    request.current?.abort();
    request.current = null;
    setBusy(false);
    setView(next);
    setMenuOpen(false);
    if (next === "analyze") setScreen(0);
  }

  async function submit(demo?: string) {
    if (request.current) return;
    setError("");
    setRetry(null);
    if (offline) { setError("Você está sem internet. Conecte-se para fazer uma análise."); return; }
    const value = mode === "image" ? file : (mode === "message" ? message : link).trim();
    if (!demo && (!value || (mode === "link" && typeof value === "string" && !validLink(value)))) {
      setError(mode === "image" ? "Escolha uma imagem primeiro." : mode === "link" ? "Cole um link completo que comece com https:// ou http://." : "Digite ou cole uma mensagem primeiro.");
      document.getElementById(`field-${mode}`)?.focus();
      return;
    }
    if (!demo && !demoMode && !anonymous) { setError("Confirme que o conteúdo não contém dados pessoais, confidenciais ou sensíveis."); return; }
    const form = new FormData();
    form.set("mode", demo ? "demo" : mode);
    form.set("content", demo ?? value ?? "");
    const controller = new AbortController();
    request.current = controller;
    const timeout = AbortSignal.timeout(32_000);
    setBusy(true);
    try {
      const response = await fetch("/api/analyze", { method: "POST", body: form, headers: anonymous ? { "X-Content-Anonymized": "true" } : undefined, signal: AbortSignal.any([controller.signal, timeout]), cache: "no-store" });
      const payload = await response.json().catch(() => null);
      if (controller.signal.aborted) return;
      if (!response.ok) {
        const fallback = response.status === 413 ? "Envie uma imagem de até 4 MB." : "Não conseguimos analisar agora. Tente novamente em instantes.";
        throw new Error(typeof payload?.error === "string" ? payload.error : fallback);
      }
      const parsed = responseSchema.safeParse(payload);
      if (!parsed.success || parsed.data.demo !== Boolean(demo)) throw new Error("Não recebemos uma resposta completa. Tente novamente.");
      setResult(parsed.data);
      setAnonymous(false); setMessage(""); setLink(""); setFile(null);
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
          {view !== "rescue" && <button className="rescue-entry" type="button" onClick={() => navigate("rescue")}><Icon name="alert" size={18}/> Já caí no golpe</button>}
          {view !== "tutorial" && <button className="menu-toggle" type="button" aria-expanded={menuOpen} aria-controls="site-menu" onClick={() => setMenuOpen(open => !open)}>
            <span>Menu</span><span aria-hidden="true" className={menuOpen ? "menu-icon open" : "menu-icon"}><i /><i /><i /></span>
          </button>}
          {view === "analyze" && <button className="mode-toggle" type="button" aria-label="Modo Fácil" aria-pressed={easy} onClick={() => {
            const next = !easy;
            setEasy(next);
            setIndex(0);
            try { sessionStorage.setItem("golpezero-easy", String(next)); } catch {}
          }}><span aria-hidden="true" className="aa">Aa</span><span>Modo Fácil</span><span aria-hidden="true" className="switch" /></button>}
          {menuOpen && <nav className="site-menu" id="site-menu" aria-label="Navegação principal">
            <button type="button" onClick={() => navigate("analyze")}><Icon name="search" size={18} /> Analisar</button>
            <button type="button" onClick={() => navigate("chat")}><Icon name="message" size={18} /> Chat com o Doutor</button>
            <button type="button" onClick={() => navigate("tutorial")}><Icon name="shield" size={18} /> Ver tutorial</button>
          </nav>}
        </div>
      </div>
    </header>
    <main className="wrap main" id="main" tabIndex={-1}>
      {view === "tutorial" ? <Tutorial onStart={startApp} /> : view === "chat" ? <Chat onAnalyze={() => navigate("analyze")} /> : view === "rescue" ? <Rescue onBack={() => navigate("analyze")} /> : <>
      {screen !== 0 && <nav aria-label="Etapas da análise">
        <ol className="progress">
          {stages.map((stage, i) => <li key={stage} aria-current={i === screen ? "step" : undefined} className={i < screen ? "done" : ""}>
            <span className="stage-number" aria-hidden="true">{i < screen ? "✓" : i + 1}</span><span>{stage}</span>
          </li>)}
        </ol>
      </nav>}
      {offline && <p className="notice" role="status"><Icon name="alert" />Você está sem internet. Conecte-se para fazer uma análise.</p>}
      <div className={screen === 0 ? "workspace analysis-home" : "workspace"}>
        <div className={screen === 0 ? "flow card analysis-panel" : "flow"}>
          <h1 ref={heading} tabIndex={-1}>{screen === 0 ? "Analisar" : screen === 1 ? "Veja o que encontramos" : "O que fazer agora?"}</h1>
          {screen === 0 && <>

            <p className="analysis-status" role="status">{demoMode ? "Modo demonstração — análise real ainda não configurada" : "Análise com IA habilitada — mensagens, links e imagens"}</p>
            <form className="form-card" onSubmit={handleForm} noValidate aria-busy={busy}>
              <fieldset disabled={busy}>
                <legend className="sr-only">Tipo de conteúdo</legend>
                <div role="tablist" aria-label="Tipo de conteúdo" className="tabs">
                  {modes.map(({ id, label }, i) => <button key={id} id={`tab-${id}`} type="button" role="tab" aria-selected={mode === id} aria-controls={`panel-${id}`} tabIndex={mode === id ? 0 : -1} onKeyDown={event => tabKey(event, i)} onClick={() => setTab(id)}><Icon name={id} />{label}</button>)}
                </div>
                {modes.map(({ id }) => <div key={id} id={`panel-${id}`} role="tabpanel" aria-labelledby={`tab-${id}`} hidden={mode !== id}>
                  {mode === id && (id === "message" ? <>
                    <label className="sr-only" htmlFor="field-message">Cole ou digite a mensagem</label>
                    <textarea id="field-message" maxLength={MAX_TEXT} value={message} onChange={event => { setAnonymous(false); setMessage(event.target.value); setError(""); setRetry(null); }} placeholder="Cole ou digite a mensagem" />
                    {message.length >= MAX_TEXT - 500 && <p className="muted small">{message.length} de {MAX_TEXT} caracteres</p>}
                  </> : id === "link" ? <>
                    <label className="sr-only" htmlFor="field-link">Cole o link</label>
                    <input id="field-link" type="url" autoComplete="off" spellCheck={false} autoCapitalize="none" maxLength={MAX_LINK} aria-describedby="link-help" placeholder="Cole o link completo" value={link} onChange={event => { setAnonymous(false); setLink(event.target.value); setError(""); setRetry(null); }} />
                    <p className="muted small" id="link-help">O site não será aberto.</p>
                  </> : <Upload file={file} onFile={next => { setAnonymous(false); setFile(next); }} report={text => { setError(text); setRetry(null); }} />)}
                </div>)}
                {((mode === "message" && message) || (mode === "link" && link)) && <button type="button" className="text-button clear" onClick={clear}>Limpar {mode === "message" ? "mensagem" : "link"}</button>}
              </fieldset>
              {!demoMode && <div className="gemini-privacy">
                <p>Plano gratuito do Gemini: o Google pode usar o conteúdo para melhorar seus serviços. Não envie dados pessoais, confidenciais ou sensíveis; remova-os do texto, link e imagem antes de enviar.</p>
                <label><input type="checkbox" checked={anonymous} onChange={event => setAnonymous(event.target.checked)} disabled={busy} /> Confirmo que o conteúdo é público, fictício ou completamente anonimizado e não contém dados pessoais, confidenciais ou sensíveis.</label>
              </div>}
              <div className="feedback" role="alert">{error}</div>
              <div>{busy && <p className="loading">Estamos analisando. Isso pode levar alguns segundos.</p>}</div>
              <button ref={analysisButton} aria-disabled={busy || offline} className="primary analyze-submit" type="submit"><Icon name="search" />{retry ? "Tentar novamente" : "Analisar possível golpe"}<Icon name="arrow" /></button>
              {busy && <button ref={cancellation} className="text-button center" type="button" onClick={cancel}>Cancelar análise</button>}
              <p className="privacy-note"><Icon name="lock" size={17} /> <span>Evite enviar senhas, códigos e dados bancários.</span></p>
              {!demoMode && <p className="provider-note">O conteúdo será enviado ao Gemini para análise. <a href="#privacidade" onClick={() => {
                const notice = document.getElementById("privacidade") as HTMLDetailsElement | null;
                if (notice) { notice.open = true; notice.querySelector("summary")?.focus(); }
              }}>Veja como seus dados são usados</a>.</p>}
            </form><div className="sr-only" role="status">{busy ? "Estamos analisando. Isso pode levar alguns segundos." : ""}</div>
            {demoMode && <details className="demo">
              <summary>Experimentar exemplos</summary>
              <p className="muted small">Exemplos prontos. Análise própria indisponível.</p>
              <ul>
                {demos.map(demo => <li key={demo.id}><button type="button" className="secondary" disabled={busy || offline} onClick={() => void submit(demo.id)}>{demo.label}</button><span>{demo.sample}</span></li>)}
              </ul>
            </details>}
          </>}
          {screen === 1 && result && <RiskResult data={result.analysis} demo={result.demo} easy={easy} guide={() => { setIndex(0); setScreen(2); }} restart={restart} />}
          {screen === 2 && result && <NextSteps data={result.analysis} demo={result.demo} easy={easy} index={index} setIndex={setIndex} back={() => setScreen(1)} restart={restart} />}
        </div>
      </div>
      </>}
    </main>
    <footer className="wrap bottom">
      <details id="privacidade" className="privacy">
        <summary><Icon name="lock" size={18} /> Privacidade</summary>
        <p>Na análise real, enviamos o conteúdo que você escolheu ao Gemini, que processa a mensagem, o endereço ou a imagem. O GolpeZero não tem conta nem histórico pessoal de análises. Quando a telemetria está configurada, registramos métricas operacionais e uma impressão digital protegida do conteúdo, sem guardar a mensagem, o endereço ou a imagem original. A conclusão do tutorial fica salva no seu navegador; as mensagens do chat de exemplo não são enviadas nem salvas. Na modalidade gratuita, o Google pode utilizar entradas e respostas para melhorar serviços, inclusive com revisão humana. Envie apenas material público, fictício ou completamente anonimizado. Não envie informações pessoais, confidenciais ou sensíveis.</p>
      </details>
      {install && <button className="secondary" type="button" onClick={async () => {
        try { await install.prompt(); await install.userChoice; } finally { setInstall(null); }
      }}>Instalar GolpeZero</button>}
    </footer>
  </div>;
}
