# Quiz Diagnóstico Financeiro — Financerize

Reconstrução estática (HTML + JS puro) do quiz publicado em
`diagnostico.financerize.com.br` (app Lovable / TanStack Start), feita por
engenharia reversa do bundle em produção.

Publicado no GitHub Pages: https://diegocns.github.io/quiz-financerize/

## Estrutura

- `index.html`: meta tags, Meta Pixel (`1345203743521733`) e carregamento do app
- `assets/app.js`: todo o fluxo (perguntas, formulário, envio, resultado)
- `assets/styles.css`: CSS Tailwind compilado do app original
- `assets/financerize-logo.png`, `favicon.png`, `assets/og-image.png`

## Fluxo

1. 8 perguntas + `q3b` condicional (só aparece se `financialControl` for
   `system_plus_spreadsheets` ou `financial_system`)
2. Formulário: nome, empresa, WhatsApp (máscara), e-mail
3. `POST` JSON (`schemaVersion 1.0`) para o webhook n8n
   `financerize-quiz-diagnostico-v1`. Timeout de 65 s; status 202 faz até 3
   novas tentativas a cada 4 s; 409/422/500/503 e erros de rede têm telas próprias
4. Resultado vindo do n8n: score geral, nível, 5 pilares, até 3 pontos de
   atenção, indicadores, soluções Financerize e CTA de WhatsApp

## Rastreamento

- Pixel: `PageView`, `Quiz_<step>` (trackCustom, uma vez por etapa),
  `Lead` (só para `services`/`recurring_services`, com `eventID` = submissionId)
  e `Contact` no clique do CTA
- `fbp`/`fbc` dos cookies e UTMs/fbclid/gclid vão no campo `attribution`
- A sessão fica em `sessionStorage` (`financerize.diagnosis.session`), então
  um reload não perde respostas

## Estado atual

Webhook e Meta Pixel desligados (fase de ajustes e testes). Para religar: preencher
`API_URL` em `assets/app.js` e voltar o snippet do Pixel no `<head>` do `index.html`.

## Configuração

As constantes ficam no topo de `assets/app.js`: `API_URL`, `WHATSAPP_NUMBER`,
textos do CTA e timeouts.
