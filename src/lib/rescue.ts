export type Incident = "pix" | "card" | "account" | "data" | "unsure";
export type RescueStep = { id: string; title: string; detail: string; href?: string; link?: string };
export const incidents: { id: Incident; label: string }[] = [
  { id: "pix", label: "Fiz um Pix para um golpista" },
  { id: "card", label: "Paguei com cartão ou boleto" },
  { id: "account", label: "Invadiram minha conta ou WhatsApp" },
  { id: "data", label: "Enviei senha, código ou dados pessoais" },
  { id: "unsure", label: "Não sei exatamente o que aconteceu" }
];
const stop: RescueStep = { id: "stop", title: "Interrompa o contato", detail: "Não envie mais dinheiro, não informe códigos e não aceite ajuda de quem prometeu recuperar seu dinheiro mediante pagamento." };
const bank: RescueStep = { id: "bank", title: "Avise seu banco agora", detail: "Use o aplicativo oficial ou o telefone do verso do cartão. Informe a fraude e peça bloqueio e contestação das operações suspeitas." };
const pix: RescueStep = { id: "med", title: "Solicite a devolução pelo MED", detail: "No aplicativo do seu banco, procure a opção de contestar o Pix ou fale com o atendimento oficial. Peça o Mecanismo Especial de Devolução (MED) quanto antes. O prazo para solicitar é de até 80 dias; a devolução não é garantida.", href: "https://www.bcb.gov.br/meubc/faqs/p/o-que-e-e-como-funciona-o-mecanismo-especial-de-devolucao-med", link: "Entenda o MED — Banco Central" };
const account: RescueStep = { id: "account", title: "Proteja suas contas", detail: "Em um dispositivo confiável, troque as senhas afetadas e as reutilizadas, encerre sessões em outros dispositivos e ative a verificação em duas etapas. Se perdeu o acesso, use a recuperação oficial do serviço." };
const evidence: RescueStep = { id: "evidence", title: "Guarde as evidências", detail: "Salve os prints, comprovantes, datas, horários e protocolos em local seguro. Não os publique nem envie dados sensíveis a desconhecidos." };
const report: RescueStep = { id: "report", title: "Registre um boletim de ocorrência", detail: "Procure a Delegacia Virtual da Polícia Civil do seu estado ou uma delegacia presencial. Informe o ocorrido e preserve o número do boletim.", href: "https://www.gov.br/pt-br/servicos/registrar-ocorrencia-policial-online", link: "Consultar serviço oficial de registro de ocorrência" };
const monitor: RescueStep = { id: "monitor", title: "Acompanhe suas contas", detail: "Confira extratos e notificações, guarde os protocolos e avise seus contatos se alguém estiver se passando por você." };
export function rescueSteps(incident: Incident): RescueStep[] {
  const specific = incident === "pix" ? [bank, pix] :
    incident === "card" ? [{ ...bank, title: "Conteste o pagamento", detail: "Fale imediatamente com seu banco ou emissor do cartão. Solicite contestação e, se os dados do cartão foram comprometidos, peça seu bloqueio. O MED é exclusivo do Pix." }] :
    incident === "account" || incident === "data" ? [account, bank] : [bank, account];
  return [stop, ...specific, evidence, report, ...(incident === "pix" || incident === "card" ? [account] : []), monitor];
}
