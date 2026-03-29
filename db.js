const mysql = require('mysql2/promise');

const pool = mysql.createPool({
  host: process.env.DB_HOST || '192.168.1.200',
  port: process.env.DB_PORT || 3306,
  user: process.env.DB_USER || 'n8n',
  password: process.env.DB_PASSWORD || 'n8n123',
  database: process.env.DB_NAME || 'concurso',
  waitForConnections: true,
  connectionLimit: 10,
});

pool.getConnection()
  .then(conn => {
    console.log('MySQL connected to database "concurso"');
    conn.release();
  })
  .catch(err => {
    console.error('MySQL connection error:', err.message);
  });

module.exports = pool;
