// Validação estrutural. Não consulta beneficiário nem registro bancário.
export function modulo10(texto) {
  let soma = 0, peso = 2;
  for (const n of [...texto].reverse()) {
    const produto = Number(n) * peso;
    soma += Math.floor(produto / 10) + produto % 10;
    peso = peso === 2 ? 1 : 2;
  }
  return (10 - soma % 10) % 10;
}
export function modulo11(texto, arrecadacao = false) {
  let soma = 0, peso = 2;
  for (const n of [...texto].reverse()) {
    soma += Number(n) * peso;
    peso = peso === 9 ? 2 : peso + 1;
  }
  const resto = soma % 11;
  if (arrecadacao) return resto < 2 ? 0 : 11 - resto;
  const dv = 11 - resto;
  return dv > 9 || dv === 0 ? 1 : dv;
}
export function validarBoleto(entrada) {
  const aviso = "A estrutura válida não confirma a autenticidade. Confira beneficiário e valor no aplicativo do banco.";
  if (typeof entrada !== "string" || !/^[\d.\s-]+$/.test(entrada)) return { valido: false, status: "Formato não reconhecido", aviso };
  const n = entrada.replace(/\D/g, "");
  let codigo, camposValidos, geralValido, tipo;
  if (n.length === 47 && n[0] !== "8") {
    tipo = "cobranca";
    codigo = n.slice(0, 4) + n[32] + n.slice(33) + n.slice(4, 9) + n.slice(10, 20) + n.slice(21, 31);
    camposValidos = [[0,9],[10,20],[21,31]].every(([a,b]) => modulo10(n.slice(a,b)) === Number(n[b]));
    geralValido = modulo11(codigo.slice(0,4) + codigo.slice(5)) === Number(codigo[4]);
  } else if (n.length === 48 && n[0] === "8" && "6789".includes(n[2])) {
    tipo = "arrecadacao";
    const digito = "67".includes(n[2]) ? modulo10 : (s) => modulo11(s, true);
    codigo = [0,12,24,36].map(i => n.slice(i,i+11)).join("");
    camposValidos = [0,12,24,36].every(i => digito(n.slice(i,i+11)) === Number(n[i+11]));
    geralValido = digito(codigo.slice(0,3) + codigo.slice(4)) === Number(codigo[3]);
  } else return { valido: false, status: "Formato não reconhecido", aviso };
  const valido = camposValidos && geralValido && (tipo !== "cobranca" || codigo[3] === "9");
  const valor = tipo === "cobranca" ? Number(codigo.slice(9,19))/100 : "68".includes(n[2]) ? Number(codigo.slice(4,15))/100 : null;
  return { tipo, valido, status: valido ? "Estrutura válida" : "Código inválido", camposValidos, geralValido, codigo, valor, aviso };
}
export function extrairBoletos(texto = "") {
  return [...texto.matchAll(/(?<!\d)\d[\d. \t-]{45,90}\d(?!\d)/g)]
    .map(m => m[0].trim()).filter(n => [47,48].includes(n.replace(/\D/g, "").length))
    .slice(0,5).map(validarBoleto);
}
