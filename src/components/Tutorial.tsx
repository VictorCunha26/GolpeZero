"use client";

import { useEffect, useRef, useState } from "react";
import Icon from "./Icon";

const steps = [
  {
    title: "Desconfie da urgência",
    description: "Ameaçar um bloqueio para fazer você agir depressa é um sinal de risco.",
    kind: "message",
    label: "Exemplo de mensagem",
    text: "Sua conta será bloqueada hoje. Regularize agora para evitar o cancelamento.",
    action: "Abra o aplicativo oficial do banco para conferir se há algum aviso.",
  },
  {
    title: "Confira antes de clicar",
    description: "Um endereço pode parecer oficial sem pertencer à empresa. O GolpeZero lê o endereço sem abrir o site.",
    kind: "link",
    label: "Exemplo de link",
    text: "https://banco-seguro.exemplo.invalid/atualizar",
    action: "No GolpeZero, escolha Link e cole o endereço que recebeu.",
  },
  {
    title: "Envie uma captura de tela",
    description: "Um print pode mostrar a conversa e o pedido suspeito, mesmo quando você não consegue copiar o texto.",
    kind: "image",
    label: "Exemplo de print de conversa",
    text: "Mãe, troquei de número. Faz um Pix de R$ 150 pra mim? Preciso agora.",
    action: "Esconda nomes, telefones e dados bancários no print. Depois escolha Imagem no GolpeZero.",
  },
] as const;

export default function Tutorial({ onStart }: { onStart: () => void }) {
  const [index, setIndex] = useState(0);
  const heading = useRef<HTMLHeadingElement>(null);
  const previous = useRef(0);
  const step = steps[index];
  const last = index === steps.length - 1;

  useEffect(() => {
    if (previous.current === index) return;
    previous.current = index;
    heading.current?.focus();
    window.scrollTo(0, 0);
  }, [index]);

  return <section className="tutorial" aria-labelledby="tutorial-title">
    <div className="tutorial-heading">
      <span className="eyebrow"><Icon name="shield" size={18} /> Passo {index + 1} de {steps.length}</span>
      <h1 id="tutorial-title" ref={heading} tabIndex={-1}>{step.title}</h1>
      <p className="intro">{step.description}</p>
    </div>
    <article className="tutorial-card card">
      <div className={`example-visual ${step.kind}`}>
        <div className="example-window">
          <div className="example-window-top" aria-hidden="true"><span /><span /><span /></div>
          <div className="example-content">
            <h2 className="example-label">{step.label}</h2>
            <p className="example-message">{step.text}</p>
          </div>
        </div>
      </div>
      <div className="tutorial-copy"><p><strong>O que fazer</strong> {step.action}</p></div>
    </article>
    <div className="tutorial-footer">
      {index > 0 && <button className="secondary" type="button" onClick={() => setIndex(index - 1)}>Voltar</button>}
      <button className="primary tutorial-start" type="button" onClick={() => last ? onStart() : setIndex(index + 1)}>
        {last ? "Entendi, começar" : "Próximo passo"} <Icon name="arrow" />
      </button>
    </div>
  </section>;
}
