# GolpeZero — ativação e validação
O código já integra a API do Gemini (texto, endereço e imagem) e a Data API do Supabase. Sem credenciais, não há chamada real nem persistência. A análise de links examina a URL sem acessar o destino; não verifica a reputação em tempo real. O Modo Resgate funciona independentemente das chaves.

## 1. Preparar o Supabase
1. Entre em https://supabase.com/dashboard e selecione o projeto.
2. No SQL Editor execute o arquivo `supabase/migrations/20261130011412_golpezero_backend.sql` se as tabelas ainda não existirem. Se a migração já tiver sido aplicada, não a execute novamente.
3. Nas configurações do projeto, copie a URL da Data API e a chave secreta de servidor (ou a chave service_role legada). Não utilize a chave pública/anon. Nunca envie a chave pelo chat ou a inclua no Git.
4. Gere localmente um segredo aleatório com `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"` para ANALYSIS_HASH_KEY.
5. O projeto já tem RLS e permissões restritas; não desative a proteção.

## 2. Ativar o Gemini e executar
Crie uma chave em https://aistudio.google.com/apikey em um projeto no plano gratuito, sem ativar faturamento. Crie `.env.local` a partir de `.env.example` e preencha as variáveis apenas no servidor:

```dotenv
GEMINI_API_KEY=
GEMINI_MODEL=gemini-3.1-flash-lite
SUPABASE_URL=
SUPABASE_SECRET_KEY=
ANALYSIS_HASH_KEY=
```

Com Node.js 22 ou superior, no terminal:
```sh
npm ci
npm run check:config
npm run dev
```

Na Vercel, cadastre as mesmas variáveis nas configurações do projeto, em Environment Variables, no ambiente desejado, e faça um novo deploy. Não use NEXT_PUBLIC_ para nenhuma chave.

## 3. Testar as três funcionalidades
- Abra http://localhost:3000/api/health (ou /api/health no domínio publicado). Espere ai=true, database=true e telemetryConfigured=true. Isso indica configuração e consulta ao catálogo; não valida a cobrança da API nem a escrita.
- Na tela principal, verifique a indicação de análise com IA habilitada. Envie uma mensagem sintética, um link https://example.org e uma imagem de teste sem dados pessoais. Confira os resultados reais e a pontuação. Se a API falhar, não haverá resposta fabricada.
- No SQL Editor do Supabase, execute a consulta abaixo. Deve haver três eventos novos. Os eventos não contêm o conteúdo original; o hash protegido permite correlação de entradas idênticas.
- Abra “Já caí no golpe” no cabeçalho, escolha Pix, cartão/boleto, invasão, compartilhamento de dados ou situação incerta. Confira os passos contextuais, os links oficiais e o checklist.
- O MED é uma orientação para solicitar contestação ao banco, não uma promessa de devolução; o app não registra BO nem realiza transações.

```sql
select created_at, input_type, risk, score, signals_count, duration_ms, provider
from public.analysis_events
order by created_at desc limit 30;

select input_type, count(*) as total,
       round(avg(duration_ms)) as tempo_medio_ms,
       count(*) filter (where risk = 'alto') as alto_risco
from public.analysis_events
where created_at >= now() - interval '7 days'
group by input_type;
```

## Validação automatizada
```sh
npm run typecheck
npm test
npm run build
npm run test:e2e
```
Os testes unitários simulam as respostas externas; os testes reais de serviços precisam das credenciais configuradas no ambiente. A telemetria persiste apenas análises reais concluídas; erros são registrados nos logs operacionais sem conteúdo original.

## Limites e privacidade da franquia gratuita
- Crie a chave em https://aistudio.google.com/apikey e confira se o projeto está no plano gratuito. Não ative faturamento se não quiser cobranças. A franquia e os limites dependem do modelo e do projeto; o aplicativo não consulta seu plano nem a cota restante. Erros de cota (429) não acionam um provedor pago ou uma resposta fabricada.
- A API gratuita usa entradas e saídas para melhoria de produtos e pode envolver revisão humana. Não envie informações confidenciais, pessoais ou sensíveis. Use mensagens públicas/anonimizadas, URLs sem identificadores privados e imagens completamente anonimizadas. A caixa de confirmação não é anonimização automática.
- Consulte https://ai.google.dev/gemini-api/docs/pricing e https://ai.google.dev/gemini-api/terms antes do uso em produção.
- Se já existirem variáveis OPENAI_API_KEY/OPENAI_MODEL na Vercel, elas não são mais utilizadas; configure GEMINI_API_KEY e GEMINI_MODEL e faça um novo deploy.
