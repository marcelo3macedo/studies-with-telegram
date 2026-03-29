const db = require('../../db');

async function getActiveSession(telegramUserId) {
  const [rows] = await db.query(
    `SELECT * FROM sessoes WHERE usuario_telegram_id = ? AND status != 'finalizada' LIMIT 1`,
    [telegramUserId]
  );
  return rows[0] || null;
}

async function getSessionById(sessionId) {
  const [rows] = await db.query('SELECT * FROM sessoes WHERE id = ?', [sessionId]);
  return rows[0] || null;
}

async function createSession(telegramUserId) {
  const [result] = await db.query(
    `INSERT INTO sessoes (usuario_telegram_id, status, data_inicio) VALUES (?, 'iniciada', NOW())`,
    [telegramUserId]
  );
  const [rows] = await db.query('SELECT * FROM sessoes WHERE id = ?', [result.insertId]);
  return rows[0];
}

async function setConhecimento(sessionId, conhecimentoId) {
  await db.query(
    `UPDATE sessoes SET conhecimento_id = ?, status = 'em_andamento' WHERE id = ?`,
    [conhecimentoId, sessionId]
  );
}

async function setPerguntaAtual(sessionId, perguntaId) {
  await db.query(
    'UPDATE sessoes SET pergunta_atual_id = ? WHERE id = ?',
    [perguntaId || null, sessionId]
  );
}

async function finalizeSession(sessionId) {
  await db.query(
    `UPDATE sessoes SET status = 'finalizada', data_fim = NOW(), pergunta_atual_id = NULL WHERE id = ?`,
    [sessionId]
  );
}

async function cancelActiveSessions(telegramUserId) {
  await db.query(
    `UPDATE sessoes SET status = 'finalizada', data_fim = NOW()
     WHERE usuario_telegram_id = ? AND status != 'finalizada'`,
    [telegramUserId]
  );
}

module.exports = {
  getActiveSession,
  getSessionById,
  createSession,
  setConhecimento,
  setPerguntaAtual,
  finalizeSession,
  cancelActiveSessions,
};
