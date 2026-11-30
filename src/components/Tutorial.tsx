"use client";

import Icon from "./Icon";

const examples = [
  {
    number: "01",
    title: "Desconfie da urgência",
    description: "Mensagens que ameaçam bloquear sua conta ou pedem uma ação imediata merecem atenção.",
    kind: "message",
    label: "AVISO IMPORTANTE",
    text: "Sua conta será bloqueada hoje. Regularize agora.",
  },
  {
    number: "02",
    title: "Confira antes de clicar",
    description: "Não abra o endereço. O GolpeZero lê o link como texto e ajuda a identificar sinais suspeitos.",
    kind: "link",
    label: "LINK RECEBIDO",
    text: "https://banco-seguro.exemplo.com",
  },
  {
    number: "03",
    title: "Envie uma captura",
    description: "Também dá para analisar uma imagem da conversa. Esconda seus dados pessoais antes.",
    kind: "image",
    label: "CAPTURA DE TELA",
    text: "Mensagem, anúncio ou conversa",
  },
];

export default function Tutorial({ onStart }: { onStart: () => void }) {
  return <section className="tutorial" aria-labelledby="tutorial-title">
    <div className="tutorial-heading">
      <span className="eyebrow"><Icon name="shield" size={18} /> Guia rápido</span>
      <h1 id="tutorial-title">Antes de clicar, confira.</h1>
      <p className="intro">O GolpeZero ajuda você a observar sinais de risco em mensagens, links e imagens. Veja como usar:</p>
    </div>
    <div className="tutorial-grid">
      {examples.map(example => <article className="tutorial-card card" key={example.number}>
        <div className={`example-visual ${example.kind}`} aria-hidden="true">
          <div className="example-window">
            <div className="example-window-top"><span /><span /><span /></div>
            <div className="example-content">
              <span className="example-label">{example.label}</span>
              <span className="example-message">{example.text}</span>
            </div>
          </div>
        </div>
        <div className="tutorial-copy">
          <span className="tutorial-number">{example.number}</span>
          <div><h2>{example.title}</h2><p>{example.description}</p></div>
        </div>
      </article>)}
    </div>
    <div className="tutorial-footer">
      <p><Icon name="lock" size={18} /> Não envie senhas, códigos ou dados bancários.</p>
      <button className="primary tutorial-start" type="button" onClick={onStart}>Entendi, começar <Icon name="arrow" /></button>
    </div>
  </section>;
}
