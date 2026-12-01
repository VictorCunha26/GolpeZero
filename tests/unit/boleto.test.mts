import { test } from "node:test";
import assert from "node:assert/strict";
import { validarBoleto, extrairBoletos, modulo10, modulo11 } from "../../src/lib/boleto.js";
test("cobrança conhecida, alteração e extração", () => {
  const linha = "00190.50095 40144.816069 06809.350314 3 37370000000100";
  assert.equal(validarBoleto(linha).valido,true);
  assert.equal(validarBoleto(linha).valor,1);
  assert.equal(validarBoleto(linha.replace("50095","50094")).valido,false);
  assert.equal(extrairBoletos(`Boleto: ${linha}`).length,1);
  assert.equal(validarBoleto("abc").valido,false);
});
test("arrecadação verifica os quatro blocos e o dígito geral", () => {
  for (const referencia of "6789") {
    const dv = "67".includes(referencia) ? modulo10 : s => modulo11(s,true);
    let codigo = `81${referencia}0` + "0".repeat(40);
    codigo = codigo.slice(0,3)+dv(codigo.slice(0,3)+codigo.slice(4))+codigo.slice(4);
    const linha = [0,11,22,33].map(i => codigo.slice(i,i+11)+dv(codigo.slice(i,i+11))).join("");
    assert.equal(validarBoleto(linha).valido,true);
    assert.equal(validarBoleto(linha.slice(0,-1)+(Number(linha.at(-1))+1)%10).valido,false);
  }
});
