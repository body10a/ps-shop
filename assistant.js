// Vercel serverless function: بيوصّل المساعد الذكي بـ Claude.
// المفتاح بيتحط في إعدادات Vercel (ANTHROPIC_API_KEY)، ومش بيظهر في الموقع.
const MODEL_DEFAULT = 'claude-haiku-5-5';

function send(res, code, obj, raw) {
  res.statusCode = code;
  res.setHeader('content-type', 'application/json');
  res.end(raw != null ? raw : JSON.stringify(obj));
}

function readBody(req) {
  if (req.body !== undefined) return Promise.resolve(typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {}));
  return new Promise((resolve, reject) => {
    let d = '';
    req.on('data', c => { d += c; if (d.length > 500000) reject(new Error('too big')); });
    req.on('end', () => { try { resolve(JSON.parse(d || '{}')); } catch (e) { reject(e); } });
    req.on('error', reject);
  });
}

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return send(res, 405, { error: { message: 'Method not allowed' } });
  const want = process.env.SHOP_KEY;
  if (!want || !req.headers || req.headers['x-shop-key'] !== want) return send(res, 401, { error: { message: 'مش مسموح' } });
  if (!process.env.ANTHROPIC_API_KEY) return send(res, 500, { error: { message: 'المساعد لسه مش متظبط: ضيف ANTHROPIC_API_KEY في إعدادات Vercel' } });
  let body;
  try { body = await readBody(req); } catch (e) { return send(res, 400, { error: { message: 'الطلب مش صحيح' } }); }
  const messages = Array.isArray(body.messages) ? body.messages.slice(-40) : [];
  if (!messages.length) return send(res, 400, { error: { message: 'مفيش رسالة' } });
  const payload = {
    model: process.env.ASSISTANT_MODEL || MODEL_DEFAULT,
    max_tokens: 1024,
    system: String(body.system || '').slice(0, 30000),
    messages
  };
  if (Array.isArray(body.tools) && body.tools.length) payload.tools = body.tools.slice(0, 30);
  try {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': process.env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify(payload)
    });
    const text = await r.text();
    res.statusCode = r.status;
    res.setHeader('content-type', 'application/json');
    res.end(text);
  } catch (e) {
    send(res, 502, { error: { message: 'مش قادر أوصل للمساعد دلوقتي' } });
  }
};
