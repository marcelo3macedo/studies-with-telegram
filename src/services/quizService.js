const db = require('../../db');

async function getKnowledgeList() {
  const [rows] = await db.query(
    'SELECT id, tema, tipo, categoria FROM conhecimentos ORDER BY tipo, categoria, tema'
  );
  return rows;
}

// Retorna o conhecimento com menos sessões finalizadas para esse usuário
async function getLeastStudiedKnowledge(telegramUserId) {
  const [rows] = await db.query(
    `SELECT c.id, c.tema, c.tipo, c.categoria,
            COUNT(s.id) AS total_sessoes
     FROM conhecimentos c
     LEFT JOIN sessoes s ON s.conhecimento_id = c.id
       AND s.usuario_telegram_id = ?
       AND s.status = 'finalizada'
     GROUP BY c.id
     ORDER BY total_sessoes ASC, RAND()
     LIMIT 1`,
    [telegramUserId]
  );
  return rows[0] || null;
}

async function getConhecimentoById(conhecimentoId) {
  const [rows] = await db.query('SELECT * FROM conhecimentos WHERE id = ?', [conhecimentoId]);
  return rows[0] || null;
}

async function getQuestionById(perguntaId) {
  const [rows] = await db.query('SELECT * FROM perguntas WHERE id = ?', [perguntaId]);
  return rows[0] || null;
}

async function getAlternatives(perguntaId) {
  const [rows] = await db.query(
    'SELECT id, descricao, correta FROM alternativas WHERE pergunta_id = ?',
    [perguntaId]
  );
  return rows;
}

async function getAlternativeById(alternativaId) {
  const [rows] = await db.query('SELECT * FROM alternativas WHERE id = ?', [alternativaId]);
  return rows[0] || null;
}

// Salva questão gerada por IA + alternativas (se objetiva) + entrada em sessao_perguntas
async function saveGeneratedQuestion(sessionId, conhecimentoId, enunciado, tipo, alternativas, ordem, explicacao) {
  const [result] = await db.query(
    'INSERT INTO perguntas (conhecimento_id, enunciado, tipo, resposta_descritiva) VALUES (?, ?, ?, ?)',
    [conhecimentoId, enunciado, tipo, explicacao || null]
  );
  const perguntaId = result.insertId;

  if (tipo === 'objetiva' && alternativas?.length) {
    for (const alt of alternativas) {
      await db.query(
        'INSERT INTO alternativas (pergunta_id, descricao, correta) VALUES (?, ?, ?)',
        [perguntaId, alt.descricao, alt.correta ? 1 : 0]
      );
    }
  }

  await db.query(
    'INSERT INTO sessao_perguntas (sessao_id, pergunta_id, ordem, respondida) VALUES (?, ?, ?, 0)',
    [sessionId, perguntaId, ordem]
  );

  return perguntaId;
}

async function markQuestionAnswered(sessionId, perguntaId) {
  await db.query(
    'UPDATE sessao_perguntas SET respondida = 1 WHERE sessao_id = ? AND pergunta_id = ?',
    [sessionId, perguntaId]
  );
}

async function countAnswered(sessionId) {
  const [rows] = await db.query(
    'SELECT COUNT(*) as count FROM sessao_perguntas WHERE sessao_id = ? AND respondida = 1',
    [sessionId]
  );
  return rows[0].count || 0;
}

async function saveObjectiveAnswer(sessionId, perguntaId, alternativaId, correta) {
  await db.query(
    `INSERT INTO respostas_usuario (pergunta_id, alternativa_id, acertou, respondido_em)
     VALUES (?, ?, ?, NOW())`,
    [perguntaId, alternativaId, correta ? 1 : 0]
  );
}

async function saveDescriptiveAnswer(sessionId, perguntaId, texto, nota, sugestao) {
  await db.query(
    `INSERT INTO respostas_usuario (pergunta_id, resposta_texto, nota, sugestao, respondido_em)
     VALUES (?, ?, ?, ?, NOW())`,
    [perguntaId, texto, nota ?? null, sugestao ?? null]
  );
}

// Faz join com sessao_perguntas pois respostas_usuario não tem sessao_id
async function getSessionSummary(sessionId) {
  const [rows] = await db.query(
    `SELECT
       COUNT(*) as total,
       SUM(CASE WHEN ru.acertou = 1 THEN 1 ELSE 0 END) as acertos,
       AVG(CASE WHEN ru.nota IS NOT NULL THEN ru.nota END) as media_nota
     FROM respostas_usuario ru
     JOIN sessao_perguntas sp ON sp.pergunta_id = ru.pergunta_id AND sp.sessao_id = ?`,
    [sessionId]
  );
  return rows[0];
}

module.exports = {
  getKnowledgeList,
  getLeastStudiedKnowledge,
  getConhecimentoById,
  getQuestionById,
  getAlternatives,
  getAlternativeById,
  saveGeneratedQuestion,
  markQuestionAnswered,
  countAnswered,
  saveObjectiveAnswer,
  saveDescriptiveAnswer,
  getSessionSummary,
};
