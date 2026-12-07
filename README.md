# Quiz Financerize — Diagnóstico Financeiro (v2)

Quiz estático (GitHub Pages) que serve os 4 produtos: Sistema, BPO, Controller e CFO.

- `assets/config.js`: WhatsApp, webhook (vazio = desligado), Pixel (vazio = desligado), aula bônus, links.
- `assets/engine.js`: perguntas, níveis, produto indicado, tabela CNAE (prestação de serviço) e textos.
- `assets/app.js`: telas (início, 5 perguntas, contato com CNPJ, análise, resultado) e payload `schemaVersion 2.0`.
- `assets/styles.css`: identidade do site (#3F4FFF, CTA #FFAD33, DM Sans).

Lógica: nível vem da P2 (cai um degrau se a P3 contradiz); produto por pontos (P1, P3, P4, P5) limitado a um degrau acima/abaixo do nível; até R$30 mil nunca recebe CFO; CNAE que não é serviço força BPO.

Webhook e Pixel desligados por enquanto. O fluxo n8n (financerize-quiz-diagnostico-v1) precisa ser adaptado ao payload 2.0 antes de religar.
