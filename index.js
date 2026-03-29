require('dotenv').config();
const express = require('express');
const cors = require('cors');
const db = require('./db');
const { handleMessage } = require('./src/handlers/messageHandler');
const { handleCallbackQuery } = require('./src/handlers/callbackHandler');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

app.post('/webhook/telegram', (req, res) => {
  const update = req.body;
  if (!update) return res.sendStatus(400);

  // Respond to Telegram immediately to avoid retries
  res.sendStatus(200);

  (async () => {
    if (update.message) {
      await handleMessage(update.message);
    }
    if (update.callback_query) {
      await handleCallbackQuery(update.callback_query);
    }
  })().catch(err => console.error('Webhook error:', err));
});

app.post('/webhook/api/telegram', (req, res) => {
  const update = req.body;
  if (!update) return res.sendStatus(400);

  // Respond to Telegram immediately to avoid retries
  res.sendStatus(200);

  (async () => {
    if (update.message) {
      await handleMessage(update.message);
    }
    if (update.callback_query) {
      await handleCallbackQuery(update.callback_query);
    }
  })().catch(err => console.error('Webhook error:', err));
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
  console.log(`Telegram webhook: POST http://localhost:${PORT}/webhook/telegram`);
});
