import { neon } from '@neondatabase/serverless';

let client;

function getClient() {
  if (!client) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error('DATABASE_URL is not set');
    client = neon(url);
  }
  return client;
}

// All queries are parameterised: sql.query('select ... where id = $1', [id])
export const sql = {
  query: (text, params = []) => getClient().query(text, params),
};
