// 서버 함수들이 같이 쓰는 도우미 (밑줄로 시작하는 파일은 주소로 열리지 않아요)
const SB_URL = process.env.SUPABASE_URL || 'https://vfwougpajwnuiahbfoml.supabase.co';
const SB_KEY = process.env.SUPABASE_ANON_KEY || 'sb_publishable_cNGh9frmNX7N1r-76pxlBw_fQ_aHoV-';
const MODEL = process.env.GEMINI_MODEL || 'gemini-flash-latest';
// 정답지 읽기는 가벼운 모델로 (무료 한도가 더 넉넉하고, 학생 채점 한도와 따로 세요)
const INGEST_MODEL = process.env.GEMINI_INGEST_MODEL || 'gemini-flash-lite-latest';

async function rpc(name, args, jwt){
  const r = await fetch(`${SB_URL}/rest/v1/rpc/${name}`, { method: 'POST', headers: { apikey: SB_KEY, Authorization: `Bearer ${jwt || SB_KEY}`, 'Content-Type': 'application/json' }, body: JSON.stringify(args || {}) });
  const t = await r.text(); let d; try { d = JSON.parse(t); } catch { d = t; }
  if (!r.ok) throw Object.assign(new Error(typeof d === 'object' ? d.message : String(d)), { db: true });
  return d;
}
// 학생 한 명이 하루에 AI를 부를 수 있는 횟수 (31_security2.sql). 그 SQL을 아직 안 돌렸으면 제한 없이 지나가요
async function overLimit(token, max = 200){
  try { return (await rpc('ai_gate', { p_token: token, p_max: max })) === false; }
  catch (e) { if (String(e.message).includes('session_expired')) throw e; return false; }
}
async function isTeacher(jwt){ if (!jwt) return false; try { return (await rpc('is_teacher', {}, jwt)) === true; } catch { return false; } }

// 첫 모델은 학생 답 읽기(무료 하루 20번), 나머지는 정답표에 없는 문항 풀기에 차례로 써요
const VISION = (process.env.GEMINI_VISION_MODELS || 'gemini-4-hydrogen,gemini-3.8-flash,gemini-3.6-flash,gemini-3-flash-preview,gemini-3.5-flash-lite,gemini-3.1-flash-lite').split(',');

// parts: [{text}|{inline_data}] → JSON 객체. 무료 한도 초과면 status 429 오류. model 이 목록이면 앞에서부터 되는 모델로
async function gemini(parts, maxTokens, model, tries = 2, think = 'medium'){
  const list = Array.isArray(model) ? model : null, m = list ? list[0] : model || MODEL, rest = list?.slice(1) || [];
  // 답이 110초 넘게 안 오면 그만 기다려요 (서버 한도 300초 안에 다음 모델까지 해 보려고)
  const g = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent`, {
    method: 'POST', headers: { 'x-goog-api-key': process.env.GEMINI_API_KEY, 'Content-Type': 'application/json' }, ...(list ? { signal: AbortSignal.timeout(110000) } : {}),
    body: JSON.stringify({ contents: [{ parts }], generationConfig: { responseMimeType: 'application/json', ...(list ? { thinkingConfig: { thinkingLevel: think } } : { temperature: 0 }), ...(maxTokens ? { maxOutputTokens: maxTokens } : {}) } }) })
    .catch(e => { if (list) return { ok: false, status: 0, text: async () => e.message }; throw e; });
  if (!g.ok && list){ const t = await g.text(), busy = g.status === 503 || g.status === 429 && /PerMinute/.test(t) && !/PerDay/.test(t); console.error('gemini', m, g.status, t.slice(0, 200));
    if (busy && tries > 1){ await new Promise(r => setTimeout(r, Math.min(30, +(t.match(/"retryDelay":\s*"([\d.]+)s/) || [])[1] || 5) * 1000 + Math.random() * 4000)); return gemini(parts, maxTokens, model, tries - 1, think); }   // 잠깐 붐비거나 1분 한도면 기다렸다 같은 모델로
    if (rest.length) return gemini(parts, maxTokens, rest, 2, think);
    throw Object.assign(new Error('ai'), { code: g.status === 429 ? 'ai_quota' : 'ai_failed' }); }
  if (g.status === 404 && m !== MODEL) return gemini(parts, maxTokens);   // 그 모델 이름이 없으면 기본 모델로
  if (g.status === 503 && tries > 0){ await new Promise(r => setTimeout(r, tries === 2 ? 4000 : 12000)); return gemini(parts, maxTokens, model, tries - 1); }   // 구글 서버가 붐빌 때
  if (g.status === 429) throw Object.assign(new Error('ai_quota'), { code: 'ai_quota' });
  if (!g.ok){ console.error('gemini', m, g.status, (await g.text()).slice(0, 300)); throw Object.assign(new Error('ai_failed'), { code: 'ai_failed' }); }
  const txt = ((await g.json()).candidates?.[0]?.content?.parts || []).filter(p => !p.thought).map(p => p.text || '').join('');
  try { return JSON.parse(txt.replace(/^\s*```(json)?|```\s*$/g, '').trim()); }
  catch { throw Object.assign(new Error('ai_unreadable'), { code: 'ai_unreadable' }); }
}
// Claude 로 읽기. ANTHROPIC_API_KEY 가 있을 때만 쓰고, 없거나 실패하면 null 을 돌려줘서 부른 쪽이 무료 모델로 넘어가요 (크레딧이 다 떨어져도 채점은 계속)
async function claude(parts, maxTokens = 8000, tries = 2){
  const k = process.env.ANTHROPIC_API_KEY; if (!k) return null;
  const content = parts.map(p => p.text != null ? { type: 'text', text: p.text } : { type: 'image', source: { type: 'base64', media_type: p.inline_data.mime_type, data: p.inline_data.data } });
  try {
    const r = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST', headers: { 'x-api-key': k, 'anthropic-version': '2023-06-01', 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(90000),
      body: JSON.stringify({ model: process.env.CLAUDE_MODEL || 'claude-sonnet-5-5', max_tokens: maxTokens, messages: [{ role: 'user', content }] }) });
    if (!r.ok){ console.error('claude', r.status, (await r.text()).slice(0, 300)); if (tries > 1 && (r.status === 429 || r.status >= 500)){ await new Promise(s => setTimeout(s, 3000 + Math.random() * 3000)); return claude(parts, maxTokens, tries - 1); } return null; }
    const d = await r.json(); console.log('claude', JSON.stringify(d.usage));
    return jsonIn((d.content || []).filter(c => c.type === 'text').map(c => c.text).join(''));
  } catch (e) { console.error('claude', e.message); return null; }
}
// 앞뒤에 말이나 ``` 가 붙어도 JSON 만 꺼내요
const jsonIn = t => JSON.parse(t.slice(t.search(/[[{]/), Math.max(t.lastIndexOf('}'), t.lastIndexOf(']')) + 1));
// 하루 무료 횟수가 찬 모델은 건너뛰고 다음 모델로 (녹음 요약·숙제 말하기·정답 사진 읽기). 긴 녹음도 기다리게 시간 제한은 두지 않아요
const BACKUP = (process.env.GEMINI_BACKUP_MODELS || 'gemini-3.5-flash-lite,gemini-3.1-flash-lite').split(',').map(s => s.trim()).filter(Boolean);
async function geminiAny(parts, maxTokens, models = [MODEL, ...BACKUP, INGEST_MODEL]){
  let last;
  for (const m of [...new Set(models)]) try { return await gemini(parts, maxTokens, m); } catch (e) { if (!String(e.code).startsWith('ai_')) throw e; last = e; console.error('geminiAny', m, e.code); }
  throw last;
}
// 구글이 받는 음성·영상 형식 이름으로 (윈도우 크롬은 m4a를 audio/x-m4a, 아이폰은 audio/mp4로 알려 줘요)
function mediaType(t, name){
  const ext = String(name || '').split('.').pop().toLowerCase();
  t = String(t || '').toLowerCase().split(';')[0].trim();
  const by = { 'audio/x-m4a': 'audio/m4a', 'audio/mp4': 'audio/m4a', 'audio/x-mp4': 'audio/m4a', 'audio/mp4a-latm': 'audio/m4a', 'audio/x-wav': 'audio/wav', 'audio/wave': 'audio/wav', 'audio/vnd.wave': 'audio/wav',
    'audio/x-mp3': 'audio/mp3', 'audio/mpeg3': 'audio/mp3', 'audio/x-mpeg': 'audio/mpeg', 'audio/x-aac': 'audio/aac', 'audio/x-flac': 'audio/flac', 'audio/x-aiff': 'audio/aiff', 'video/quicktime': 'video/mov', 'audio/3gpp': 'video/3gpp', 'audio/amr': 'audio/amr' };
  if (by[t]) return by[t];
  if (/^(audio|video)\/[\w.+-]+$/.test(t)) return t;
  return { m4a: 'audio/m4a', mp3: 'audio/mp3', wav: 'audio/wav', aac: 'audio/aac', ogg: 'audio/ogg', flac: 'audio/flac', webm: 'audio/webm', mp4: 'video/mp4', mov: 'video/mov', '3gp': 'video/3gpp' }[ext] || 'audio/mpeg';
}
// 오래 걸리는 일(사진 채점·녹음 요약): 10초가 넘으면 빈칸을 10초마다 보내 휴대폰 브라우저가 기다리다 끊지 않게 해요.
// 그때부터는 상태가 200으로 나가니 오류는 본문의 error 로 알려요 (화면은 error 가 있으면 실패로 봐요)
function keepAlive(res){
  let on = false;
  const t = setInterval(() => { try { if (!on){ on = true; res.statusCode = 200; res.setHeader('Content-Type', 'application/json; charset=utf-8'); res.setHeader('Cache-Control', 'no-store'); } res.write(' '); } catch {} }, 10000);
  return (code, obj) => { clearInterval(t); if (!on) return res.status(code).json(obj); res.end(JSON.stringify(code >= 400 ? { ...obj, error: obj?.error || 'server' } : obj)); };
}
const img = d => ({ inline_data: { mime_type: 'image/jpeg', data: String(d).replace(/^data:image\/\w+;base64,/, '') } });
// 학생 사진은 가장 선명하게 읽어요
const photo = d => ({ ...img(d), mediaResolution: { level: 'MEDIA_RESOLUTION_ULTRA_HIGH' } });
const circ = (v, max = 40) => v == null ? null : String(v).trim().replace(/[①②③④⑤⑥⑦⑧⑨]/g, c => '①②③④⑤⑥⑦⑧⑨'.indexOf(c) + 1).slice(0, max);

// 학생 표시 읽는 법 (read-answers, photo-grade 가 같이 써요)
const MARKS = `- 사진 한 장을 조금 겹치게 둘로 나눠 진하게 바꿔 보냈을 수 있어요. 같은 문항이 두 번 보이면 둘 다 보고 한 번만 적어요.
- 연필이 흐려도 자세히 봐요. 문항마다 보기 번호 하나하나와 그 둘레, 문제 글 위와 옆 빈 곳을 다 살펴본 뒤에 정해요.
- 체크(✓), 동그라미, 덧칠이 닿은 보기 번호가 학생 답이에요. 체크의 긴 꼬리가 윗줄 글자까지 올라가도 꺾인 끝이 닿은 번호가 답이에요.
- 문제 근처에 손으로 쓴 숫자(동그라미 친 숫자 포함)도 학생 답이에요. 글자 위에 겹쳐 써 있어도 봐요. 표시한 보기와 숫자가 다르면, 숫자가 또렷할 때는 숫자를, 흐리거나 낙서 같으면 표시한 보기를 답으로 해요.
- 보기에 X를 긋거나 여러 보기에 빗금(/)을 그은 것은 지운 보기라 답이 아니에요. 빗금 없는 보기나 체크·동그라미가 있는 보기가 답이에요. 빗금이 딱 한 보기에만 있고 다른 표시가 없으면 그 보기가 답이에요. ㄱ·ㄴ·ㄷ 옆의 O, X는 맞는 말인지 적어 둔 것이지 답이 아니에요.
- (가)(나)(다), ㉠㉡㉢, ㄱㄴㄷ에 하나씩 쓴 답은 학생이 쓴 기호와 낱말을 짝 그대로 적어요(예: "㉠ 산소, ㉡ 질소"). 순서를 바꾸거나 맞는 짝으로 고치지 마세요.
- 뒷장이 비쳐 거꾸로 보이는 글자는 무시해요.
- 정답일 것 같은 보기를 적지 마세요. 학생이 틀린 답을 골랐으면 틀린 그대로 적어요.`;

module.exports = { overLimit, claude, jsonIn, keepAlive, geminiAny, mediaType, MARKS, VISION, photo, SB_URL, SB_KEY, INGEST_MODEL, rpc, isTeacher, gemini, img, circ };
