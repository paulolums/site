import dotenv from 'dotenv';
import { createClient } from '@supabase/supabase-js';
import http from 'node:http';
import { parse } from 'node:url';

dotenv.config();

const port = Number(process.env.PORT || 3002);
const supabaseUrl = process.env.SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseServiceKey) {
  throw new Error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in environment variables.');
}

const supabase = createClient(supabaseUrl, supabaseServiceKey, {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
  },
});

function sendJson(
  res: http.ServerResponse,
  statusCode: number,
  body: unknown,
  origin = '*'
) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  });
  res.end(JSON.stringify(body));
}

async function readBody(req: http.IncomingMessage): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];

    req.on('data', (chunk) => {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    });

    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString();

      if (!raw.trim()) {
        resolve({});
        return;
      }

      try {
        resolve(JSON.parse(raw));
      } catch (error) {
        reject(new Error('JSON inválido'));
      }
    });

    req.on('error', (error) => reject(error));
  });
}

async function getReviews() {
  const { data, error } = await supabase
    .from('reviews')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) {
    throw new Error(error.message);
  }

  return data ?? [];
}

async function createReview(payload: Record<string, unknown>) {
  const name = String(payload.name ?? '').trim();
  const text = String(payload.text ?? '').trim();

  if (!name || !text) {
    throw new Error('Nome e comentário são obrigatórios');
  }

  if (name.length > 40 || text.length > 300) {
    throw new Error('Nome ou comentário excedem o limite permitido');
  }

  const { error } = await supabase.from('reviews').insert([{ name, text }]);

  if (error) {
    throw new Error(error.message);
  }

  return { ok: true };
}

const server = http.createServer(async (req, res) => {
  const url = parse(req.url ?? '/', true);

  if (req.method === 'OPTIONS') {
    sendJson(res, 200, { ok: true });
    return;
  }

  if (url.pathname === '/reviews') {
    try {
      if (req.method === 'GET') {
        const reviews = await getReviews();
        sendJson(res, 200, { reviews });
        return;
      }

      if (req.method === 'POST') {
        const body = await readBody(req);
        const result = await createReview(body);
        sendJson(res, 201, result);
        return;
      }

      sendJson(res, 405, { error: 'Método não permitido' });
      return;
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Erro interno';
      sendJson(res, 500, { error: message });
      return;
    }
  }

  sendJson(res, 404, { error: 'Rota não encontrada' });
});

server.listen(port, () => {
  console.log(`Servidor rodando em http://localhost:${port}`);
});
