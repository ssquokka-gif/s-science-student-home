// 서버 함수들이 같이 쓰는 도우미 (밑줄로 시작하는 파일은 주소로 열리지 않아요)
const SB_URL = process.env.SUPABASE_URL || 'https://vfwougpajwnuiahbfoml.supabase.co';
const SB_KEY = process.env.SUPABASE_ANON_KEY || 'sb_publishable_cNGh9frmNX7N1r-76pxlBw_fQ_aHoV-';
const MODEL = process.env.GEMINI_MODEL || 'gemini-flash-latest';

async function rpc(name, args, jwt){
  const r = await fetch(`${SB_URL}/rest/v1/rpc/${name}`, { method: 'POST', headers: { apikey: SB_KEY, Authorization: `Bearer ${jwt || SB_KEY}`, 'Content-Type': 'application/json' }, body: JSON.stringify(args || {}) });
  const t = await r.text(); let d; try { d = JSON.parse(t); } catch { d = t; }
  if (!r.ok) throw Object.assign(new Error(typeof d === 'object' ? d.message : String(d)), { db: true });
  return d;
}
async function isTeacher(jwt){ if (!jwt) return false; try { return (await rpc('is_teacher', {}, jwt)) === true; } catch { return false; } }

// parts: [{text}|{inline_data}] → JSON 객체. 무료 한도 초과면 status 429 오류.
async function gemini(parts, maxTokens){
  const g = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
    method: 'POST', headers: { 'x-goog-api-key': process.env.GEMINI_API_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ contents: [{ parts }], generationConfig: { responseMimeType: 'application/json', temperature: 0, ...(maxTokens ? { maxOutputTokens: maxTokens } : {}) } }) });
  if (g.status === 429) throw Object.assign(new Error('ai_quota'), { code: 'ai_quota' });
  if (!g.ok){ console.error('gemini', g.status, (await g.text()).slice(0, 300)); throw Object.assign(new Error('ai_failed'), { code: 'ai_failed' }); }
  const txt = ((await g.json()).candidates?.[0]?.content?.parts || []).filter(p => !p.thought).map(p => p.text || '').join('');
  try { return JSON.parse(txt.replace(/^\s*```(json)?|```\s*$/g, '').trim()); }
  catch { throw Object.assign(new Error('ai_unreadable'), { code: 'ai_unreadable' }); }
}
const img = d => ({ inline_data: { mime_type: 'image/jpeg', data: String(d).replace(/^data:image\/\w+;base64,/, '') } });
const circ = v => v == null ? null : String(v).trim().replace(/[①②③④⑤]/g, c => '①②③④⑤'.indexOf(c) + 1).slice(0, 40);

module.exports = { SB_URL, SB_KEY, rpc, isTeacher, gemini, img, circ };
