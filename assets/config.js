// Configuração do quiz. Edite aqui sem mexer no app.js.
window.FZ_CONFIG = {
  // WhatsApp do SDR (Rafael), só números com DDI 55.
  whatsapp: "5561982761789",

  // Webhook (n8n). Vazio = não envia (o lead aparece só no console).
  // Para religar: "https://nutri-n8n-blueocean.hrkyv4.easypanel.host/webhook/financerize-quiz-diagnostico-v1"
  // (o fluxo do n8n precisa ser adaptado ao payload 2.0 antes).
  webhookUrl: "",

  // Meta Pixel "Pixel Financerize" (BM Financerize). Vazio = desligado.
  metaPixelId: "1345203743521733",

  // Aula: não aparece na página; vai no payload para a automação enviar no dia seguinte (surpresa)
  aula: {
    titulo: "Aula de gestão financeira com Gabriel Tarhun",
    duracao: "1h39 de aula",
    url: "https://www.youtube.com/watch?v=gMYXYBqsXVI" // trocar pelo link não listado
  },

  siteUrl: "https://financerize.com.br/",
  privacyUrl: "https://financerize.com.br/politica-de-privacidade/"
};
