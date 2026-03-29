const OpenAI = require('openai');
const fs = require('fs');
const path = require('path');

const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
const MODEL = 'gpt-4o';

const PROMPTS_DIR = path.join(__dirname, '../prompts');

function loadPrompt(filename) {
  return fs.readFileSync(path.join(PROMPTS_DIR, filename), 'utf-8');
}

function fillPrompt(template, vars) {
  return template.replace(/\{(\w+)\}/g, (_, key) => vars[key] ?? '');
}

async function generateObjectiveQuestion(tema) {
  const systemPrompt = fillPrompt(loadPrompt('generate_objective.txt'), { tema });

  const response = await client.chat.completions.create({
    model: MODEL,
    temperature: 0.9,
    response_format: { type: 'json_object' },
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: `Gere uma questão sobre: ${tema}` },
    ],
  });

  return JSON.parse(response.choices[0].message.content);
}

async function generateDescriptiveQuestion(tema) {
  const systemPrompt = fillPrompt(loadPrompt('generate_descriptive.txt'), { tema });

  const response = await client.chat.completions.create({
    model: MODEL,
    temperature: 0.9,
    response_format: { type: 'json_object' },
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: `Gere uma questão discursiva sobre: ${tema}` },
    ],
  });

  return JSON.parse(response.choices[0].message.content);
}

async function evaluateDescriptive(enunciado, resposta) {
  const systemPrompt = loadPrompt('evaluate_descriptive.txt');

  const response = await client.chat.completions.create({
    model: MODEL,
    temperature: 0.3,
    response_format: { type: 'json_object' },
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: `Pergunta: ${enunciado}\n\nResposta do candidato: ${resposta}` },
    ],
  });

  return JSON.parse(response.choices[0].message.content);
}

module.exports = { generateObjectiveQuestion, generateDescriptiveQuestion, evaluateDescriptive };
