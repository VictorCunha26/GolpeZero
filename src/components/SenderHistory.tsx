"use client";

import { useEffect, useRef, useState } from "react";
import { findSender, forgetSender, normalizeSender, recordSender, senderEntries, type SenderEntry } from "../lib/sender-history";
import Icon from "./Icon";

const failure = "O histórico não está disponível neste navegador.";

export function SenderField() {
  const [value, setValue] = useState("");
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState(false);
  const [alreadySaved, setAlreadySaved] = useState(false);

  useEffect(() => {
    let active = true;
    void findSender(value).then(entry => {
      if (active && entry) setNotice(`Atenção. Este remetente já aparece no seu histórico (${entry.count} ${entry.count === 1 ? "registro" : "registros"}). Confirme por outro canal.`);
    }).catch(() => { if (active) setNotice(failure); });
    return () => { active = false; };
  }, [value]);

  async function save() {
    if (!normalizeSender(value)) {
      setNotice("Informe um telefone com DDD, um e-mail ou um domínio válido.");
      return;
    }
    setSaving(true);
    try {
      const entry = await recordSender(value);
      if (entry) {
        setNotice(`Remetente marcado como suspeito. ${entry.count} ${entry.count === 1 ? "registro" : "registros"} neste navegador.`);
        setAlreadySaved(true);
      }
    } catch { setNotice(failure); }
    finally { setSaving(false); }
  }

  return <details className="sender-field">
    <summary>Verificar remetente</summary>
    <label htmlFor="sender-id">Telefone, e-mail ou domínio do remetente</label>
    <input id="sender-id" name={alreadySaved ? undefined : "sender"} type="text" value={value} maxLength={254}
      autoComplete="off" autoCapitalize="none" spellCheck={false} disabled={saving}
      onChange={event => { setValue(event.target.value); setNotice(""); setAlreadySaved(false); }}
      aria-describedby="sender-hint" />
    <p id="sender-hint" className="muted small">Opcional. Usado apenas no histórico deste navegador.</p>
    <button className="secondary" type="button" disabled={saving || alreadySaved} onClick={() => void save()}>Registrar suspeita</button>
    <div role="status">{notice && <p className="notice"><Icon name="alert" />{notice}</p>}</div>
  </details>;
}

export function SenderHistory({ back }: { back: () => void }) {
  const [entries, setEntries] = useState<SenderEntry[]>([]);
  const title = useRef<HTMLHeadingElement>(null);
  const [notice, setNotice] = useState("");
  useEffect(() => {
    const refresh = () => setEntries(senderEntries());
    refresh();
    title.current?.focus();
    window.addEventListener("storage", refresh);
    return () => window.removeEventListener("storage", refresh);
  }, []);
  return <section className="flow">
    <h1 tabIndex={-1} ref={title}>Histórico de remetentes</h1>
    <div className="card result-card">
      <p className="muted">Registros deste navegador. Um aviso indica suspeita e precisa ser confirmado.</p>
      {entries.length ? <ul className="example-list">
        {entries.map(entry => <li className="history-entry" key={entry.id}>
          <div><strong>{entry.label}</strong><p className="muted small">{entry.count} {entry.count === 1 ? "registro" : "registros"} · {new Date(entry.lastSeen).toLocaleDateString("pt-BR")}</p></div>
          <button className="secondary" type="button" aria-label={"Remover " + entry.label} onClick={() => {
            try { forgetSender(entry.id); setEntries(senderEntries()); setNotice("Registro removido."); }
            catch { setNotice(failure); }
          }}>Remover</button>
        </li>)}
      </ul> : <p className="notice">Nenhum remetente registrado.</p>}
      <p role="status">{notice}</p>
      <button className="primary" type="button" onClick={back}>Voltar para análise</button>
    </div>
  </section>;
}
