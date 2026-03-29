-- Quiz system migrations
-- Run in the `concurso` database

CREATE TABLE IF NOT EXISTS conhecimentos (
  id INT AUTO_INCREMENT PRIMARY KEY,
  nome VARCHAR(255) NOT NULL,
  descricao TEXT,
  tipo ENUM('geral', 'especifico') NOT NULL DEFAULT 'geral'
);

CREATE TABLE IF NOT EXISTS perguntas (
  id INT AUTO_INCREMENT PRIMARY KEY,
  conhecimento_id INT NOT NULL,
  enunciado TEXT NOT NULL,
  tipo ENUM('objetiva', 'descritiva') NOT NULL,
  FOREIGN KEY (conhecimento_id) REFERENCES conhecimentos(id)
);

CREATE TABLE IF NOT EXISTS alternativas (
  id INT AUTO_INCREMENT PRIMARY KEY,
  pergunta_id INT NOT NULL,
  descricao TEXT NOT NULL,
  correta BOOLEAN NOT NULL DEFAULT 0,
  FOREIGN KEY (pergunta_id) REFERENCES perguntas(id)
);

CREATE TABLE IF NOT EXISTS sessoes (
  id INT AUTO_INCREMENT PRIMARY KEY,
  usuario_telegram_id BIGINT NOT NULL,
  conhecimento_id INT,
  status ENUM('iniciada', 'em_andamento', 'finalizada') NOT NULL DEFAULT 'iniciada',
  pergunta_atual_id INT,
  data_inicio DATETIME NOT NULL DEFAULT NOW(),
  data_fim DATETIME,
  FOREIGN KEY (conhecimento_id) REFERENCES conhecimentos(id)
);

CREATE TABLE IF NOT EXISTS sessao_perguntas (
  id INT AUTO_INCREMENT PRIMARY KEY,
  sessao_id INT NOT NULL,
  pergunta_id INT NOT NULL,
  ordem INT NOT NULL,
  respondida BOOLEAN NOT NULL DEFAULT 0,
  FOREIGN KEY (sessao_id) REFERENCES sessoes(id),
  FOREIGN KEY (pergunta_id) REFERENCES perguntas(id)
);

CREATE TABLE IF NOT EXISTS respostas_usuario (
  id INT AUTO_INCREMENT PRIMARY KEY,
  sessao_id INT NOT NULL,
  pergunta_id INT NOT NULL,
  alternativa_id INT,
  resposta_texto TEXT,
  correta BOOLEAN,
  nota DECIMAL(4, 2),
  sugestao TEXT,
  data_resposta DATETIME NOT NULL DEFAULT NOW(),
  FOREIGN KEY (sessao_id) REFERENCES sessoes(id),
  FOREIGN KEY (pergunta_id) REFERENCES perguntas(id),
  FOREIGN KEY (alternativa_id) REFERENCES alternativas(id)
);

-- Temas menos estudados (gerados por IA)
INSERT INTO conhecimentos (nome, descricao, tipo) VALUES
  -- Conhecimentos Gerais (perguntas objetivas geradas por IA)
  ('Atualidades e Geopolítica Mundial',    'Eventos recentes, relações internacionais e conflitos globais',  'geral'),
  ('Ciência, Tecnologia e Inovação',       'IA, computação quântica, biotecnologia e transformação digital', 'geral'),
  ('Meio Ambiente e Sustentabilidade',     'Políticas ambientais, acordos climáticos e desenvolvimento sustentável', 'geral'),
  ('História e Cultura do Brasil',         'Brasil contemporâneo, identidade cultural e política nacional',  'geral'),

  -- Conhecimentos Específicos (perguntas discursivas geradas por IA)
  ('Improbidade Administrativa',           'Lei 8.429/92 atualizada pela Lei 14.230/2021',                   'especifico'),
  ('Nova Lei de Licitações (Lei 14.133)',  'Modalidades, critérios de julgamento e penalidades',             'especifico'),
  ('Lei de Acesso à Informação (LAI)',     'Lei 12.527/2011 — transparência e sigilo da informação pública', 'especifico'),
  ('Ética no Serviço Público',             'Decreto 1.171/94 — código de ética e responsabilidade funcional','especifico');
