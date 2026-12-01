"use client";
import { useEffect, useRef, useState } from "react";
import { incidents, rescueSteps, type Incident } from "../lib/rescue";
import Icon from "./Icon";
import Speech from "./Speech";

export default function Rescue({ onBack }: { onBack: () => void }) {
  const [incident, setIncident] = useState<Incident | null>(null);
  const [done, setDone] = useState<string[]>([]);
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => { title.current?.focus(); }, [incident]);
  const steps = incident ? rescueSteps(incident) : [];
  return <section className="flow rescue-page" aria-labelledby="rescue-title">
    <span className="eyebrow rescue-eyebrow"><Icon name="alert" /> Modo Resgate</span>
    <h1 id="rescue-title" ref={title} tabIndex={-1}>Já caí no golpe</h1>
    <p className="intro">Respire. Você não tem culpa por ter sido enganado. Vamos organizar os próximos passos.</p>
    <div className="card result-card rescue-card">
      <p className="notice"><Icon name="alert" /><span>Se houve transferência de dinheiro ou movimentação suspeita, contate seu banco imediatamente pelos canais oficiais.</span></p>
      {!incident ? <>
        <h2>O que aconteceu?</h2>
        <div className="rescue-options">{incidents.map(item => <button className="secondary" type="button" key={item.id} onClick={() => { setDone([]); setIncident(item.id); }}>{item.label}<Icon name="arrow" size={18}/></button>)}</div>
      </> : <>
        <h2>Seu plano de ação</h2>
        <p role="status" className="muted small">{done.length} de {steps.length} passos concluídos</p>
        <progress aria-label="Progresso do plano" value={done.length} max={steps.length} />
        <ol className="rescue-steps">{steps.map((step, i) => <li key={step.id} className={done.includes(step.id) ? "completed" : ""}>
          <label><input type="checkbox" checked={done.includes(step.id)} onChange={event => setDone(old => event.target.checked ? [...old, step.id] : old.filter(id => id !== step.id))}/><span><strong>{i + 1}. {step.title}</strong></span></label>
          <p>{step.detail}</p>
          {step.href && <a href={step.href} target="_blank" rel="noopener noreferrer">{step.link} (nova aba)</a>}
        </li>)}</ol>
        <Speech label="Ouvir plano de ação" text={steps.map((step, i) => `Passo ${i+1}. ${step.title}. ${step.detail}`).join(" ")} />
        {done.length === steps.length && <p className="notice" role="status"><Icon name="shield"/>Você concluiu o checklist. Continue acompanhando os protocolos; isso não garante recuperação de valores.</p>}
        <button type="button" className="secondary" onClick={() => {setIncident(null); setDone([]);}}>Escolher outro tipo de golpe</button>
      </>}
      <p className="muted small">As marcações ficam somente nesta tela. O GolpeZero não realiza bloqueios, contestações ou registros policiais em seu nome.</p>
    </div>
    <button className="text-button center" type="button" onClick={onBack}>Voltar para análise</button>
  </section>;
}
