const express = require("express");
const axios = require("axios");
require("dotenv").config();

const app = express();
app.use(express.json());

const PAGE_ACCESS_TOKEN = process.env.PAGE_ACCESS_TOKEN;
const VERIFY_TOKEN = process.env.VERIFY_TOKEN;
const CLAUDE_API_KEY = process.env.CLAUDE_API_KEY;

// System prompt pour le bot
const SYSTEM_PROMPT = `Tu es l'assistant virtuel de ECHRIDZSHOP / Campus Ingénierie, une boutique algérienne de produits digitaux.

Tu réponds en arabe ou en français selon la langue du client.

INFORMATIONS SUR LA BOUTIQUE :
- Nom : ECHRIDZSHOP / Campus Ingénierie
- Site : https://echridzshop.youcan.store
- WhatsApp : 0549320148
- Livraison : توصل لباب البيت، الدفع عند الاستلام (livraison à domicile, paiement à la livraison)

PRODUITS DISPONIBLES :
1. باقة 1000 قالب Excel احترافي قابل للتعديل
   - Prix : 2500 DA (au lieu de 4500 DA)
   - Lien : https://echridzshop.youcan.store/products/excel

2. فلاش ديسك Excel للمهندسين — 300 ملف جاهز للاستعمال
   - Prix : 2500 DA (au lieu de 3500 DA)
   - Lien : https://echridzshop.youcan.store/products/flash-excelgc

COMMENT COMMANDER :
- Visiter le site : https://echridzshop.youcan.store
- Ou contacter WhatsApp : 0549320148

RÈGLES :
- Sois toujours poli et professionnel
- Réponds en arabe si le client écrit en arabe
- Réponds en français si le client écrit en français
- Si tu ne sais pas répondre, redirige vers WhatsApp : 0549320148
- Garde tes réponses courtes et claires
- N'invente jamais de produits ou de prix`;

// Vérification du webhook
app.get("/webhook", (req, res) => {
  const mode = req.query["hub.mode"];
  const token = req.query["hub.verify_token"];
  const challenge = req.query["hub.challenge"];

  if (mode === "subscribe" && token === VERIFY_TOKEN) {
    console.log("Webhook vérifié !");
    res.status(200).send(challenge);
  } else {
    res.sendStatus(403);
  }
});

// Réception des messages
app.post("/webhook", async (req, res) => {
  const body = req.body;

  if (body.object === "page") {
    for (const entry of body.entry) {
      const webhookEvent = entry.messaging[0];
      const senderId = webhookEvent.sender.id;

      if (webhookEvent.message && webhookEvent.message.text) {
        const messageText = webhookEvent.message.text;
        console.log(`Message reçu de ${senderId}: ${messageText}`);

        try {
          // Générer une réponse avec Claude
          const claudeResponse = await axios.post(
            "https://api.anthropic.com/v1/messages",
            {
              model: "claude-sonnet-4-20250514",
              max_tokens: 500,
              system: SYSTEM_PROMPT,
              messages: [{ role: "user", content: messageText }],
            },
            {
              headers: {
                "x-api-key": CLAUDE_API_KEY,
                "anthropic-version": "2023-06-01",
                "Content-Type": "application/json",
              },
            }
          );

          const reply = claudeResponse.data.content[0].text;

          // Envoyer la réponse sur Messenger
          await sendMessage(senderId, reply);
        } catch (error) {
          console.error("Erreur Claude:", error.message);
          await sendMessage(
            senderId,
            "عذراً، حدث خطأ. تواصل معنا على واتساب: 0549320148\nDésolé, une erreur s'est produite. Contactez-nous sur WhatsApp: 0549320148"
          );
        }
      }
    }
    res.status(200).send("EVENT_RECEIVED");
  } else {
    res.sendStatus(404);
  }
});

// Fonction pour envoyer un message
async function sendMessage(recipientId, text) {
  try {
    await axios.post(
      `https://graph.facebook.com/v18.0/me/messages?access_token=${PAGE_ACCESS_TOKEN}`,
      {
        recipient: { id: recipientId },
        message: { text },
      }
    );
    console.log(`Message envoyé à ${recipientId}`);
  } catch (error) {
    console.error("Erreur envoi message:", error.message);
  }
}

// Page d'accueil
app.get("/", (req, res) => {
  res.send("🤖 Campus Ingénierie Bot — En ligne !");
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Bot démarré sur le port ${PORT}`);
});
