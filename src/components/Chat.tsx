"use client";

import { useMemo, useState, type FormEvent } from "react";
import Icon from "./Icon";

type Message = { id: number; sender: "you" | "support"; text: string; time: string };
type Status = "open" | "resolved";

const initialMessages: Message[] = [
  { id: 1, sender: "you", text: "Recebi uma mensagem dizendo que minha conta será bloqueada. O link é seguro?", time: "14:32" },
  { id: 2, sender: "support", text: "Não clique no link nem informe códigos. Abra o aplicativo oficial do seu banco ou ligue para o número no verso do cartão para confirmar.", time: "14:33" },
];

export default function Chat({ onAnalyze }: { onAnalyze: () => void }) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"all" | Status>("all");
  const [status, setStatus] = useState<Status>("open");
  const [messages, setMessages] = useState(initialMessages);
  const [draft, setDraft] = useState("");
  const [notice, setNotice] = useState("");

  const visible = useMemo(() => {
    const matchesSearch = "Jlagoa".toLowerCase().includes(query.trim().toLowerCase());
    return matchesSearch && (filter === "all" || filter === status);
  }, [filter, query, status]);

  function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = draft.trim();
    if (!text) {
      setNotice("Escreva uma mensagem antes de enviar.");
      return;
    }
    const time = new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", minute: "2-digit" }).format(new Date());
    setMessages(previous => [...previous, { id: Date.now(), sender: "you", text, time }]);
    setDraft("");
    setNotice("Esta conversa é um exemplo. Para analisar uma mensagem ou link, use a ferramenta de análise.");
  }

  return <section className="chat-page" aria-labelledby="chat-title">
    <div className="chat-heading">
      <div><span className="eyebrow"><Icon name="message" size={18} /> Atendimento</span><h1 id="chat-title">Chat com o Doutor</h1></div>
      <span className="example-badge">Conversa de exemplo</span>
    </div>
    <div className="chat-layout card">
      <aside className="conversation-list" aria-label="Lista de conversas">
        <h2>Conversas</h2>
        <label className="conversation-search">
          <Icon name="search" size={19} />
          <span className="sr-only">Pesquisar conversas</span>
          <input value={query} onChange={event => setQuery(event.target.value)} placeholder="Pesquisar conversas" />
        </label>
        <div className="conversation-filters" aria-label="Filtrar conversas">
          {([["all", "Todas"], ["open", "Em aberto"], ["resolved", "Resolvidas"]] as const).map(([id, label]) =>
            <button type="button" key={id} className={filter === id ? "active" : ""} aria-pressed={filter === id} onClick={() => setFilter(id)}>{label}</button>
          )}
        </div>
        {visible ? <button type="button" className="conversation-item" aria-current="true">
          <span className="conversation-avatar" aria-hidden="true">J</span>
          <span className="conversation-info"><strong>Jlagoa</strong><small>{status === "open" ? "Em aberto" : "Resolvida"} · Exemplo</small></span>
          {status === "open" && <span className="conversation-unread" aria-label="Conversa aberta" />}
        </button> : <p className="empty-conversations">Nenhuma conversa encontrada.</p>}
      </aside>
      <div className="conversation">
        <header className="conversation-header">
          <span className="conversation-avatar" aria-hidden="true">J</span>
          <div><strong>Jlagoa</strong><small>{status === "open" ? "Conversa em aberto" : "Conversa resolvida"}</small></div>
          <button type="button" className="resolve-button" onClick={() => setStatus(value => value === "open" ? "resolved" : "open")}>
            {status === "open" ? "Resolver" : "Reabrir conversa"}
          </button>
        </header>
        <div className="chat-messages" aria-live="polite">
          <p className="chat-date">Hoje · Conversa de exemplo</p>
          {messages.map(message => <article className={`chat-message ${message.sender}`} key={message.id}>
            <p>{message.text}</p><time>{message.time}</time>
          </article>)}
          <p className="chat-hint">Dica: você também pode <button type="button" onClick={onAnalyze}>analisar uma mensagem ou link</button>.</p>
        </div>
        <form className="chat-compose" onSubmit={send}>
          <label htmlFor="chat-message">Mensagem</label>
          <p className="chat-disclaimer">Chat ilustrativo: mensagens não são enviadas a um atendente nem ficam salvas.</p>
          <div className="compose-row">
            <input id="chat-message" value={draft} onChange={event => { setDraft(event.target.value); setNotice(""); }} placeholder="Escreva sua mensagem..." />
            <button className="send-button" type="submit" aria-label="Enviar mensagem"><Icon name="arrow" /></button>
          </div>
          <p className="chat-notice" role="status">{notice}</p>
        </form>
      </div>
    </div>
  </section>;
}
