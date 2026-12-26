// Vercel serverless function: المساعد الذكي بيكلم Claude من هنا.
// المفتاح بيفضل في إعدادات Vercel (ANTHROPIC_API_KEY) ومش بيظهر في الموقع.
// الرد بيتبعت لحظة بلحظة (streaming)، والتعليمات والأدوات بتتخزن في الكاش عشان تبقى أسرع وأرخص.
const MODEL_DEFAULT = 'claude-sonnet-5-6';
const MAX_TOKENS = 2048;

function send(res, code, obj) {
  res.statusCode = code;
  res.setHeader('content-type', 'application/json');
  res.end(JSON.stringify(obj));
}

function readBody(req) {
  if (req.body !== undefined) return Promise.resolve(typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {}));
  return new Promise((resolve, reject) => {
    let d = '';
    req.on('data', c => { d += c; if (d.length > 800000) reject(new Error('too big')); });
    req.on('end', () => { try { resolve(JSON.parse(d || '{}')); } catch (e) { reject(e); } });
    req.on('error', reject);
  });
}

module.exports = async function handler(req, res) {
  res.setHeader('cache-control', 'no-store');
  if (req.method !== 'POST') return send(res, 405, { error: { message: 'Method not allowed' } });
  const want = process.env.SHOP_KEY;
  if (!want || !req.headers || req.headers['x-shop-key'] !== want) return send(res, 401, { error: { message: 'مش مسموح' } });
  if (!process.env.ANTHROPIC_API_KEY) return send(res, 500, { error: { message: 'المساعد لسه مش متظبط: ضيف ANTHROPIC_API_KEY في إعدادات Vercel' } });
  let body;
  try { body = await readBody(req); } catch (e) { return send(res, 400, { error: { message: 'الطلب مش صحيح' } }); }
  const messages = Array.isArray(body.messages) ? body.messages.slice(-40) : [];
  if (!messages.length) return send(res, 400, { error: { message: 'مفيش رسالة' } });

  const system = [];
  if (body.instructions) system.push({ type: 'text', text: String(body.instructions).slice(0, 20000), cache_control: { type: 'ephemeral' } });
  if (body.context) system.push({ type: 'text', text: String(body.context).slice(0, 30000) });
  const tools = Array.isArray(body.tools) ? body.tools.slice(0, 30) : [];
  if (tools.length) tools[tools.length - 1] = Object.assign({}, tools[tools.length - 1], { cache_control: { type: 'ephemeral' } });

  const stream = body.stream !== false;
  const payload = { model: process.env.ASSISTANT_MODEL || MODEL_DEFAULT, max_tokens: MAX_TOKENS, messages, stream };
  if (system.length) payload.system = system;
  if (tools.length) payload.tools = tools;

  let up;
  try {
    up = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': process.env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify(payload)
    });
  } catch (e) { return send(res, 502, { error: { message: 'مش قادر أوصل للمساعد دلوقتي' } }); }

  if (!up.ok || !stream || !up.body) {
    const text = await up.text();
    res.statusCode = up.status || 502;
    res.setHeader('content-type', 'application/json');
    return res.end(text);
  }

  res.statusCode = 200;
  res.setHeader('content-type', 'text/event-stream; charset=utf-8');
  res.setHeader('cache-control', 'no-cache, no-transform');
  res.setHeader('x-accel-buffering', 'no');
  const reader = up.body.getReader();
  if (typeof res.on === 'function') res.on('close', () => { try { reader.cancel(); } catch (e) {} });
  try {
    for (;;) {
      const r = await reader.read();
      if (r.done) break;
      res.write(Buffer.from(r.value));
    }
  } catch (e) { /* the client went away or the upstream cut off */ }
  res.end();
};
