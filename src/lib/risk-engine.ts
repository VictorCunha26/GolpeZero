import { categories, risks } from "./risk-contract.ts";
export { categories, risks };
export type Risk = typeof risks[number];
export type Category = typeof categories[number];

export type Evidence = {
  id: string; category: Category; label: string; description: string;
  weight: number; source: "rule" | "url" | "pix" | "ai";
};

export function normalized(value: string) {
  return value.normalize("NFKD").replace(/\p{M}|\p{Cf}/gu, "").toLowerCase().replace(/\s+/gu, " ").trim();
}

export function scoreRisk(score: number): Risk {
  return score >= 60 ? "alto" : score >= 30 ? "atencao" : "baixo";
}

export function scoreEvidence(evidence: Evidence[]) {
  return Math.min(100, [...new Map(evidence.map(item => [item.id, item.weight])).values()].reduce((total, weight) => total + weight, 0));
}

export function textEvidence(text: string): Evidence[] {
  const value = normalized(text);
  const requests = value.replace(/\b(?:nao|nunca|jamais)\s+(?:(?:me|nos|lhe)\s+)?(?:envie|informe|forneca|compartilhe|manda|mande|digite|confirme|faca|pague|transfira|clique|acesse|abra|passe|diga)\b/g, " [aviso] ");
  const urgency = /\b(agora mesmo|imediatamente|ultim[oa] (aviso|chance)|em ate \d+ (minutos?|horas?)|prazo (acaba|termina) hoje|com urgencia|aja agora)\b/.test(value);
  const payment = /\b(?:faz(?:er|a)?|faca|envie|manda|mande|mandar|pague|pag(?:ar|amento)|preciso|solicito|realize|realizar|transfira|transferir)\b.{0,36}\b(?:pix|transferencia|deposito|dinheiro|r\$ ?\d)|\b(?:transfira|deposite|pague)\b.{0,16}\b(?:\d+|taxa|valor)\b/.test(requests);
  const pix = payment && /\bpix\b/.test(value);
  const credential = /\b(?:envie|informe|forneca|compartilhe|manda|mande|digite|confirme|me passa|me passe|me diga)\b.{0,25}\b(?:senha|token|codigo(?: (?:(?:por|de|do|via) )?sms| de verificacao| de seguranca))\b/.test(requests);
  const number = /\b(?:troquei|mudei) (?:de |meu |o meu )?(?:numero|celular)\b|\b(?:este|esse) e (?:o )?meu (?:novo numero|numero novo)\b/.test(value);
  const family = /(?:^|\b)(mae|pai|filh[oa]|vo|vovo)[!,.: ]|\b(?:sou (?:seu|sua) (?:filh[oa]|net[oa]))\b/.test(value);
  const prize = /\b(?:voce ganhou|foi sorteado|foi sorteada|parabens.{0,24}(?:ganhou|premio)|resgate (?:seu|o) premio)\b/.test(value);
  const fee = /\b(?:pague|deposite|envie|taxa)\b.{0,35}\b(?:liber(?:ar|acao)|premio|adiantad[ao]|antecipad[ao])\b|\b(?:taxa antecipada|pagamento adiantado)\b/.test(value);
  const block = /\b(?:conta|cartao|acesso)\b.{0,24}\b(?:sera|vai ser|pode ser|foi) bloquead[oa]\b/.test(value);
  const click = /\b(?:clique (?:aqui|no link|neste link)|acesse (?:o|este) link|abra (?:o|este) link)\b/.test(requests);
  const authority = /\b(?:aqui e|falamos d[ao]|somos d[ao]|em nome d[ao]|sou (?:da|do|agente d[ao]))\b.{0,28}\b(?:receita federal|policia|banco|banco central|correios|governo|delegacia)\b/.test(value);
  const pressure = /\b(?:nao conte (?:a|para) ninguem|mantenha (?:isso|em) sigilo|nao ligue para (?:ninguem|o banco)|ultima chance|sob pena de|nao fale com ninguem)\b/.test(value);
  const signals: Evidence[] = [];
  const add = (match: boolean, id: string, category: Category, label: string, description: string, weight: number) => {
    if (match) signals.push({ id, category, label, description, weight, source: "rule" });
  };
  add(urgency, "urgency", "urgency", "Pressa para agir", "A mensagem pede uma ação imediata ou estabelece um prazo curto.", 18);
  add(pix, "pix-request", "pix", "Pedido de Pix", "A mensagem pede que você faça um Pix.", 32);
  add(payment && !pix, "transfer-request", "payment", "Pedido de transferência ou pagamento", "A mensagem pede o envio de dinheiro.", 27);
  add(credential, "credential-request", "credentials", "Pedido de informação secreta", "A mensagem pede senha, token ou código de confirmação.", 62);
  add(number, "number-change", "impersonation", "Troca de número", "A pessoa afirma que está usando um número novo.", 14);
  add(family && (number || payment), "family-context", "impersonation", "Possível imitação de familiar", "A mensagem usa uma referência familiar junto a uma troca de número ou pedido de dinheiro.", 22);
  add(prize, "unexpected-prize", "prize", "Promessa de prêmio", "A mensagem diz que você ganhou um prêmio.", 24);
  add(fee && (prize || payment || /taxa antecipada/.test(value)), "upfront-fee", "payment", "Cobrança antecipada", "A mensagem liga um pagamento adiantado à liberação de algo.", 39);
  add(block, "account-block", "urgency", "Aviso de bloqueio", "A mensagem afirma que uma conta, cartão ou acesso será bloqueado ou já foi bloqueado.", 22);
  add(click, "click-request", "link", "Pedido de clique", "A mensagem pede que você abra um link.", 12);
  add(authority, "authority-claim", "authority", "Uso do nome de uma instituição", "Quem enviou a mensagem afirma falar em nome de uma instituição.", 17);
  add(pressure, "psychological-pressure", "social_engineering", "Pressão ou pedido de sigilo", "A mensagem pressiona você a agir ou pede que não fale com outras pessoas.", 21);
  return signals;
}
