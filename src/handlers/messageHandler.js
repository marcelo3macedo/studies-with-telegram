const tg = require('../telegram');
const sessionService = require('../services/sessionService');
const quizService = require('../services/quizService');
const openaiService = require('../services/openaiService');

const MAX_QUESTIONS = 5;

async function handleMessage(message) {
  const chatId = message.chat.id;
  const telegramUserId = message.from.id;
  const text = (message.text || '').trim();

  if (text === '/start' || text === '/reiniciar') {
    return startNewSession(chatId, telegramUserId);
  }

  let session = await sessionService.getActiveSession(telegramUserId);

  if (!session) {
    return startNewSession(chatId, telegramUserId);
  }

  if (session.status === 'iniciada') {
    return autoSelectAndStart(chatId, telegramUserId, session.id);
  }

  if (session.status === 'em_andamento') {
    if (!session.pergunta_atual_id) {
      return sendNextQuestion(chatId, session.id);
    }

    const pergunta = await quizService.getQuestionById(session.pergunta_atual_id);
    if (!pergunta) return sendNextQuestion(chatId, session.id);

    if (pergunta.tipo === 'descritiva') {
      return processDescriptiveAnswer(chatId, session, pergunta, text);
    }

    await tg.sendMessage(chatId, '👆 Selecione uma das alternativas acima.');
  }
}

async function startNewSession(chatId, telegramUserId) {
  await sessionService.cancelActiveSessions(telegramUserId);
  const session = await sessionService.createSession(telegramUserId);
  return autoSelectAndStart(chatId, telegramUserId, session.id);
}

async function autoSelectAndStart(chatId, telegramUserId, sessionId) {
  const conhecimento = await quizService.getLeastStudiedKnowledge(telegramUserId);
  await sessionService.setConhecimento(sessionId, conhecimento.id);

  const isGeral = conhecimento.tipo === 'Conhecimentos Gerais';
  const tipoLabel = isGeral
    ? '📰 Conhecimentos Gerais (objetiva)'
    : '⚖️ Conhecimentos Específicos (discursiva)';

  await tg.sendMessage(
    chatId,
    `🎯 Tema selecionado: <b>${conhecimento.tema}</b>\n${tipoLabel}\n\nQuestões geradas por IA — cada sessão é única!`
  );

  return sendNextQuestion(chatId, sessionId);
}

async function sendNextQuestion(chatId, sessionId) {
  const answered = await quizService.countAnswered(sessionId);
  const session = await sessionService.getSessionById(sessionId);
  const conhecimento = await quizService.getConhecimentoById(session.conhecimento_id);
  const isGeral = conhecimento.tipo === 'Conhecimentos Gerais';
  const maxQuestions = isGeral ? MAX_QUESTIONS : 1;

  if (answered >= maxQuestions) {
    await sessionService.finalizeSession(sessionId);
    const summary = await quizService.getSessionSummary(sessionId);
    return sendSummary(chatId, summary);
  }

  const current = answered + 1;

  await tg.sendMessage(chatId, `⏳ Gerando questão ${current} de ${maxQuestions}...`);

  let perguntaId;
  let enunciado;

  if (isGeral) {
    const generated = await openaiService.generateObjectiveQuestion(conhecimento.tema);
    const alternativasEmbaralhadas = generated.alternativas
      .map(a => ({ a, sort: Math.random() }))
      .sort((x, y) => x.sort - y.sort)
      .map(({ a }) => a);
    perguntaId = await quizService.saveGeneratedQuestion(
      sessionId, session.conhecimento_id, generated.enunciado, 'objetiva', alternativasEmbaralhadas, current, generated.explicacao
    );
    enunciado = generated.enunciado;
  } else {
    const generated = await openaiService.generateDescriptiveQuestion(conhecimento.tema);
    perguntaId = await quizService.saveGeneratedQuestion(
      sessionId, session.conhecimento_id, generated.enunciado, 'descritiva', null, current
    );
    enunciado = generated.enunciado;
  }

  await sessionService.setPerguntaAtual(sessionId, perguntaId);

  const progress = `<i>Questão ${current}/${maxQuestions} — ${conhecimento.tema}</i>\n\n`;

  if (isGeral) {
    const alternatives = await quizService.getAlternatives(perguntaId);
    const labels = ['A', 'B', 'C', 'D'];
    const altText = alternatives.map((a, i) => `${labels[i]}) ${a.descricao}`).join('\n');
    const keyboard = [alternatives.map((a, i) => ({
      text: labels[i],
      callback_data: `alternativa:${a.id}:${perguntaId}:${sessionId}`,
    }))];
    return tg.sendMessage(chatId, `${progress}❓ <b>${enunciado}</b>\n\n${altText}`, {
      reply_markup: { inline_keyboard: keyboard },
    });
  }

  return tg.sendMessage(
    chatId,
    `${progress}✏️ <b>${enunciado}</b>\n\n<i>Digite sua resposta completa:</i>`
  );
}

async function processDescriptiveAnswer(chatId, session, pergunta, text) {
  if (!text || text.length < 10) {
    return tg.sendMessage(chatId, '✍️ Por favor, elabore uma resposta mais completa.');
  }

  await tg.sendMessage(chatId, '⏳ Avaliando sua resposta...');

  const { nota, sugestao, dicas } = await openaiService.evaluateDescriptive(pergunta.enunciado, text);

  await quizService.saveDescriptiveAnswer(session.id, pergunta.id, text, nota, sugestao);
  await quizService.markQuestionAnswered(session.id, pergunta.id);
  await sessionService.setPerguntaAtual(session.id, null);

  const notaFormatada = nota !== null ? Number(nota).toFixed(1) : '—';
  let emoji = '📖';
  if (nota >= 8) emoji = '🏆';
  else if (nota >= 6) emoji = '👍';
  else if (nota >= 4) emoji = '📝';

  let feedbackText = `✅ <b>Resposta registrada!</b> ${emoji}\n\n`;
  feedbackText += `📊 Nota: <b>${notaFormatada}/10</b>\n`;
  feedbackText += `💡 ${sugestao}`;

  if (dicas?.length) {
    feedbackText += '\n\n🔍 <b>Dicas de melhoria:</b>\n';
    feedbackText += dicas.map((d, i) => `${i + 1}. ${d}`).join('\n');
  }

  await tg.sendMessage(chatId, feedbackText);

  return sendNextQuestion(chatId, session.id);
}

async function sendSummary(chatId, summary) {
  const acertos = Number(summary.acertos) || 0;
  const total = Number(summary.total) || 0;
  const pct = total > 0 ? Math.round((acertos / total) * 100) : 0;

  let emoji = '🙁';
  if (pct >= 80) emoji = '🏆';
  else if (pct >= 60) emoji = '👍';
  else if (pct >= 40) emoji = '📖';

  let text = `🏁 <b>Quiz finalizado!</b> ${emoji}\n\n`;
  if (acertos > 0 || total > 0) {
    text += `✅ Acertos: <b>${acertos}/${total}</b> (${pct}%)\n`;
  }
  if (summary.media_nota != null) {
    text += `📊 Média discursivas: <b>${Number(summary.media_nota).toFixed(1)}/10</b>\n`;
  }
  text += '\nDigite /start para um novo quiz.';

  return tg.sendMessage(chatId, text);
}

module.exports = { handleMessage, sendNextQuestion };
