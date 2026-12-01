"use client";

import { useEffect, useRef, useState } from "react";
import { forgetSender, senderEntries, senderHistoryChange, type SenderEntry } from "../lib/sender-history";
import Icon from "./Icon";

const failure = "O histórico não está disponível neste navegador.";

function useSenderEntries() {
  const [entries, setEntries] = useState<SenderEntry[]>([]);
  useEffect(() => {
    const refresh = () => setEntries(senderEntries());
    refresh();
    window.addEventListener("storage", refresh);
    window.addEventListener(senderHistoryChange, refresh);
    return () => {
      window.removeEventListener("storage", refresh);
      window.removeEventListener(senderHistoryChange, refresh);
    };
  }, []);
  return entries;
}

export function RecentSenders({ open }: { open: () => void }) {
  const entries = useSenderEntries();
  return <aside className="card examples-panel history-panel" aria-labelledby="recent-senders">
    <h2 id="recent-senders">Histórico de remetentes</h2>
    <div className="support-body">
    {entries.length > 0 ? <ul className="example-list">
      {entries.slice(0, 3).map(entry => <li className="history-entry" key={entry.id}>
        <div><strong>{entry.label}</strong><p className="muted small">{entry.count} {entry.count === 1 ? "registro" : "registros"}</p></div>
      </li>)}
    </ul> : <p className="muted small">Nenhum remetente registrado.</p>}
    <button className="secondary" type="button" onClick={open}>Ver histórico <Icon name="arrow" size={18} /></button>
    </div>
  </aside>;
}

export function SenderHistory({ back }: { back: () => void }) {
  const entries = useSenderEntries();
  const title = useRef<HTMLHeadingElement>(null);
  const [notice, setNotice] = useState("");
  useEffect(() => { title.current?.focus(); }, []);
  return <section className="flow">
    <h1 tabIndex={-1} ref={title}>Histórico de remetentes</h1>
    <div className="card result-card">
      <p className="muted">Registros deste navegador. Um aviso indica suspeita e precisa ser confirmado.</p>
      {entries.length ? <ul className="example-list">
        {entries.map(entry => <li className="history-entry" key={entry.id}>
          <div><strong>{entry.label}</strong><p className="muted small">{entry.count} {entry.count === 1 ? "registro" : "registros"} · {new Date(entry.lastSeen).toLocaleDateString("pt-BR")}</p></div>
          <button className="secondary" type="button" aria-label={"Remover " + entry.label} onClick={() => {
            try { forgetSender(entry.id); setNotice("Registro removido."); }
            catch { setNotice(failure); }
          }}>Remover</button>
        </li>)}
      </ul> : <p className="notice">Nenhum remetente registrado.</p>}
      <p role="status">{notice}</p>
      <button className="primary" type="button" onClick={back}>Voltar para análise</button>
    </div>
  </section>;
}
