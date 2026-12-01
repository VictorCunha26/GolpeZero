# Backend de detecção do GolpeZero

## Pipeline

`POST /api/analyze` valida tipo, tamanho e arquivo. Regras contextuais analisam a mensagem em memória. O analisador de URL só examina os componentes do endereço. O parser Pix valida TLV, moeda, país e CRC sem resolver a chave ou abrir endereços. Em seguida, o backend envia entradas textuais com mascaramento e screenshots redimensionadas sem metadados ao Gemini. O modelo recebe os dados como conteúdo não confiável e usa Structured Outputs sem ferramentas. O resultado funde as evidências locais e o retorno validado do modelo.

- `analysis.score` vai de 0 a 100. As faixas são 0–29 (baixo), 30–59 (atenção) e 60–100 (alto). O resultado usa o maior valor entre o total determinístico limitado a 100 e o piso da faixa da IA. É uma pontuação de triagem.
- `analysis.evidence` contém `id`, `category`, `label`, `description`, `weight` e `source` (`rule`, `url`, `pix` ou `ai`). Sinais da IA têm peso zero porque a contribuição do modelo entra pelo piso. A lista legada de até cinco sinais continua disponível para a interface.
- Em demonstração, as quatro respostas prontas também recebem pontuação e evidências das regras. Sem chave, envios próprios continuam retornando 503. Se o banco falhar, a análise usa o catálogo local. Se o provedor de IA falhar, a API continua retornando o erro correspondente.
- A análise de texto mascara formatos comuns brasileiros de CPF, telefone, e-mail e cartão. Remove também consulta e fragmento dos endereços enviados ao modelo e mascara códigos Pix reconhecidos. Esse tratamento tem cobertura limitada para formatos atípicos. Para imagens, esconda os dados sensíveis antes de enviar. O parser Pix retorna metadados apenas internamente.
- O resultado é orientativo. Domínios semelhantes podem ser legítimos. Um domínio presente no catálogo ou um código Pix estruturalmente válido não certifica o endereço, a página ou o destinatário.

[Manual de padrões do Pix, Banco Central](https://www.bcb.gov.br/content/estabilidadefinanceira/pix/Regulamento_Pix/II_ManualdePadroesparaIniciacaodoPix.pdf)

## Banco

A migração `supabase/migrations/20261130011412_golpezero_backend.sql` cria e semeia as tabelas.

| Tabela | Campos |
| --- | --- |
| `analysis_events` | `id` UUID, `input_type`, `risk`, `score`, `signals_count`, `duration_ms`, `provider`, `input_hash`, `created_at` |
| `official_entities` | `id` UUID, `name`, `category`, `official_domains` (array), `created_at`, `updated_at` |

As duas tabelas têm RLS ativa. A Data API concede ao servidor somente a inserção de eventos e a leitura do catálogo. A migração inclui 11 entidades iniciais. Eventos de análise bem-sucedida podem armazenar uma impressão digital HMAC-SHA-256 do texto normalizado ou dos bytes da imagem preparada, com separação por tipo de entrada. O segredo evita comparações por terceiros que tenham acesso apenas aos hashes. A igualdade entre hashes ainda permite correlacionar entradas idênticas. O evento não contém conteúdo original nem identificadores extraídos.

Os logs estruturados registram tipo de entrada, faixa de risco, score, tempos total, regras e IA, status HTTP e situação da persistência. Hashes, conteúdo e mensagens brutas de serviços externos ficam fora dos logs da aplicação. Chamadas ao banco têm limite de 900 ms por operação.

[Privilégios e RLS da Data API do Supabase](https://supabase.com/docs/guides/api/securing-your-api)

## Deploy

1. Em um projeto Supabase com Data API habilitada, aplique a migração pelo SQL Editor ou por `supabase db push` com o projeto vinculado.
2. Na Vercel, configure as variáveis abaixo no ambiente de destino como variáveis de servidor e publique um novo build.
3. Consulte `GET /api/health`. `ai` indica se a chave está configurada. `database` indica se o catálogo semeado pode ser consultado. `status` é `ok` quando as duas condições são satisfeitas e a configuração de telemetria está presente. `telemetryConfigured` indica presença da URL, chave e segredo de hash; não comprova uma inserção. O health não valida uma chamada paga nem grava um evento.
4. Envie uma mensagem sintética, confira o score e as evidências de `/api/analyze` e verifique no Supabase que o evento contém apenas os campos operacionais.

| Variável | Uso |
| --- | --- |
| `GEMINI_API_KEY` | Necessária para análise de conteúdo próprio |
| `GEMINI_MODEL` | Opcional. Padrão `gemini-3.1-flash-lite` |
| `SUPABASE_URL` | URL HTTPS do projeto, necessária para ativar o banco |
| `SUPABASE_SECRET_KEY` | Chave secreta de servidor da Data API |
| `SUPABASE_SERVICE_ROLE_KEY` | Alternativa legada à chave secreta |
| `ANALYSIS_HASH_KEY` | Segredo aleatório com pelo menos 32 caracteres para ativar a gravação de eventos |

Os únicos serviços integrados são Gemini e Supabase. O código não consulta RDAP, Google Safe Browsing ou URLhaus. O controle de requisições existente continua em memória por instância.
