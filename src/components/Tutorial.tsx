"use client";

import { useEffect, useRef, useState } from "react";
import Icon from "./Icon";
import Speech from "./Speech";

const steps = [
  {
    title: "Desconfie da urgência",
    description: "A ameaça de bloqueio tenta fazer você agir com pressa.",
    kind: "message",
    label: "Exemplo de mensagem",
    before: "Sua conta será ", highlight: "bloqueada hoje", after: ". Regularize agora.",
    action: "Abra o aplicativo oficial do banco para conferir se há algum aviso.",
  },
  {
    title: "Confira antes de clicar",
    description: "O nome parece de banco. O domínio destacado mostra onde o endereço realmente aponta.",
    kind: "link",
    label: "Exemplo de link",
    before: "https://banco-seguro.", highlight: "exemplo.invalid", after: "/atualizar",
    action: "No GolpeZero, escolha Link e cole o endereço que recebeu.",
  },
  {
    title: "Envie uma captura de tela",
    description: "Neste print, a pessoa diz que mudou de número e já pede dinheiro.",
    kind: "image",
    label: "Exemplo de print de conversa",
    before: "Mãe, troquei de número. ", highlight: "Faz um Pix de R$ 150", after: " pra mim?",
    action: "Cubra os dados pessoais no print e envie pela opção Imagem.",
  },
] as const;

export default function Tutorial({ assistive, onStart }: { assistive: boolean; onStart: () => void }) {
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
            <p className="example-message">{step.before}<mark>{step.highlight}</mark>{step.after}</p>
          </div>
        </div>
      </div>
      <div className="tutorial-copy"><p><strong>O que fazer</strong> {step.action}</p></div>
    </article>
    {assistive && <Speech key={index} label="Ouvir este passo" text={`Passo ${index + 1} de ${steps.length}. ${step.title}. ${step.description} ${step.label}. ${step.before}${step.highlight}${step.after} O que fazer. ${step.action}`} />}
    <div className="tutorial-footer">
      {index > 0 && <button className="secondary" type="button" onClick={() => setIndex(index - 1)}>Voltar</button>}
      <button className="primary tutorial-start" type="button" onClick={() => last ? onStart() : setIndex(index + 1)}>
        {last ? "Entendi, começar" : "Próximo passo"} <Icon name="arrow" />
      </button>
    </div>
  </section>;
}
