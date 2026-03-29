const tg = require('../telegram');
const sessionService = require('../services/sessionService');
const quizService = require('../services/quizService');
const { sendNextQuestion } = require('./messageHandler');

async function handleCallbackQuery(callbackQuery) {
  const chatId = callbackQuery.message.chat.id;
  const telegramUserId = callbackQuery.from.id;
  const data = callbackQuery.data;
  const callbackQueryId = callbackQuery.id;

  await tg.answerCallbackQuery(callbackQueryId);

  // Resposta objetiva: alternativa:<alternativaId>:<perguntaId>:<sessionId>
  if (data.startsWith('alternativa:')) {
    const [, altIdStr, pergIdStr, sessIdStr] = data.split(':');
    const alternativaId = parseInt(altIdStr);
    const perguntaId = parseInt(pergIdStr);
    const sessionId = parseInt(sessIdStr);

    const session = await sessionService.getActiveSession(telegramUserId);
    if (!session || session.id !== sessionId) {
      return tg.sendMessage(chatId, '⚠️ Sessão expirada. Digite /start para recomeçar.');
    }

    if (session.pergunta_atual_id !== perguntaId) {
      return tg.sendMessage(chatId, '⚠️ Esta questão já foi respondida.');
    }

    const alternativa = await quizService.getAlternativeById(alternativaId);
    if (!alternativa) return;

    await quizService.saveObjectiveAnswer(sessionId, perguntaId, alternativaId, alternativa.correta);
    await quizService.markQuestionAnswered(sessionId, perguntaId);
    await sessionService.setPerguntaAtual(sessionId, null);

    if (alternativa.correta) {
      await tg.sendMessage(chatId, '✅ <b>Correto!</b> 🎉');
    } else {
      const [alternativas, pergunta] = await Promise.all([
        quizService.getAlternatives(perguntaId),
        quizService.getQuestionById(perguntaId),
      ]);
      const correta = alternativas.find(a => a.correta);

      let msg = `❌ <b>Incorreto!</b>\n\n`;
      msg += `✅ Resposta correta:\n<i>${correta?.descricao || '—'}</i>`;
      if (pergunta?.resposta_descritiva) {
        msg += `\n\n💡 <b>Por quê?</b>\n${pergunta.resposta_descritiva}`;
      }
      await tg.sendMessage(chatId, msg);
    }

    return sendNextQuestion(chatId, sessionId);
  }
}

module.exports = { handleCallbackQuery };
