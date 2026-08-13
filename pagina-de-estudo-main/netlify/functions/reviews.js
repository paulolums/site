const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

const supabase = supabaseUrl && supabaseServiceKey
    ? createClient(supabaseUrl, supabaseServiceKey, {
        auth: {
            persistSession: false,
            autoRefreshToken: false
        }
    })
    : null;

function jsonResponse(statusCode, body) {
    return {
        statusCode,
        headers: {
            'Content-Type': 'application/json',
            'Access-Control-Allow-Origin': '*',
            'Access-Control-Allow-Headers': 'Content-Type',
            'Access-Control-Allow-Methods': 'GET, POST, OPTIONS'
        },
        body: JSON.stringify(body)
    };
}

exports.handler = async function handler(event) {
    if (event.httpMethod === 'OPTIONS') {
        return jsonResponse(200, { ok: true });
    }

    if (!supabase) {
        return jsonResponse(500, {
            error: 'Variáveis de ambiente do Supabase não configuradas.'
        });
    }

    try {
        if (event.httpMethod === 'GET') {
            const { data, error } = await supabase
                .from('reviews')
                .select('*')
                .order('created_at', { ascending: false });

            if (error) {
                return jsonResponse(500, { error: error.message });
            }

            return jsonResponse(200, { reviews: data || [] });
        }

        if (event.httpMethod === 'POST') {
            const body = event.body ? JSON.parse(event.body) : {};
            const name = String(body.name || '').trim();
            const text = String(body.text || '').trim();

            if (!name || !text) {
                return jsonResponse(400, {
                    error: 'Nome e comentário são obrigatórios.'
                });
            }

            if (name.length > 40 || text.length > 300) {
                return jsonResponse(400, {
                    error: 'Nome ou comentário excedem o limite permitido.'
                });
            }

            const { error } = await supabase
                .from('reviews')
                .insert([{ name, text }]);

            if (error) {
                return jsonResponse(500, { error: error.message });
            }

            return jsonResponse(201, { ok: true });
        }

        return jsonResponse(405, {
            error: 'Método não permitido.'
        });
    } catch (error) {
        return jsonResponse(500, {
            error: error.message || 'Erro interno do servidor.'
        });
    }
};
