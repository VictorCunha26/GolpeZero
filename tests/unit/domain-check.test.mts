import {test} from 'node:test';
import assert from 'node:assert/strict';
import {checkDomain} from '../../src/lib/domain-check.ts';
const signal = new AbortController().signal;
test('RDAP usa domínio registrável e consulta reputação', async () => {
 const urls:string[]=[];
 const result = await checkDomain('https://login.example.com.br/conta',signal,{key:'teste',now:Date.parse('2026-01-03'),fetchFn:async(url) => {
  urls.push(String(url));
  const data=String(url).includes('iana.org') ? {services:[[['br'],['https://rdap.registro.br/']]]} : String(url).includes('googleapis') ? {matches:[{threatType:'SOCIAL_ENGINEERING'}]} : {events:[{eventAction:'registration',eventDate:'2026-01-01'}]};
  return new Response(JSON.stringify(data),{status:200});
 }});
 assert.ok(urls.includes('https://rdap.registro.br/domain/example.com.br'));
 assert.match(result.checks[0].detail,/2 dias/);
 assert.equal(result.evidence[0].id,'url-threat-list');
});
test('falhas externas e falta de chave são explícitas', async()=>{
 const result=await checkDomain('https://example.com',signal,{key:'',fetchFn:async()=>{throw Error();}});
 assert.match(result.checks[0].detail,/indisponível/);
 assert.match(result.checks[1].detail,/não configurada/);
 assert.equal(result.evidence.length,0);
});
test('resposta de reputação vazia é distinta de falha',async()=>{
 const result=await checkDomain('https://example.com',signal,{key:'teste',fetchFn:async()=>new Response('{}',{status:200})});
 assert.match(result.checks[1].detail,/Sem registro/);
 assert.equal(result.evidence.length,0);
});
