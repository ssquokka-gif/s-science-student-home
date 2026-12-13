// 수업 녹음(음성·영상)을 무료 Gemini로 요약해요. 파일은 선생님 브라우저에서 구글로 바로 올라가고(이 서버를 거치지 않음), 48시간 뒤 구글에서 지워져요.
//  POST {a:'start', jwt, size, mime, name} → 올릴 주소
//  POST {a:'sum', jwt, file, mime}        → 요약 (잡담·사적인 이야기·칭찬은 빼고 수업 내용만)
const { isTeacher, geminiAny, mediaType, keepAlive } = require('./_gemini');
const G = 'https://generativelanguage.googleapis.com';

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'method' });
  const key = process.env.GEMINI_API_KEY; if (!key) return res.status(503).json({ error: 'no_ai_key' });
  let send = (code, obj) => res.status(code).json(obj);
  try {
    const b = req.body || {};
    if (!(await isTeacher(b.jwt))) return res.status(403).json({ error: 'not_teacher' });
    if (b.a === 'start'){
      const size = +b.size, mime = mediaType(b.mime, b.name); if (!(size > 0 && size < 2e9)) return res.status(400).json({ error: 'bad_request' });
      const r = await fetch(`${G}/upload/v1beta/files`, { method: 'POST', headers: { 'x-goog-api-key': key, 'X-Goog-Upload-Protocol': 'resumable', 'X-Goog-Upload-Command': 'start',
        'X-Goog-Upload-Header-Content-Length': String(size), 'X-Goog-Upload-Header-Content-Type': mime, 'Content-Type': 'application/json',
        ...(req.headers.origin ? { Origin: req.headers.origin } : {}) }, body: JSON.stringify({ file: { display_name: String(b.name || 'lesson').slice(0, 100) } }) });
      const url = r.headers.get('x-goog-upload-url');
      if (!r.ok || !url){ console.error('start', r.status, (await r.text()).slice(0, 300)); return res.status(502).json({ error: r.status === 429 ? 'ai_quota' : 'ai_failed' }); }
      return res.status(200).json({ url, mime });
    }
    if (b.a === 'sum'){
      const name = String(b.file || ''); if (!/^files\/[\w-]+$/.test(name)) return res.status(400).json({ error: 'bad_request' });
      send = keepAlive(res);
      let f;
      for (let i = 0; i < 40; i++){   // 구글이 파일을 다 받아 정리할 때까지 기다려요
        f = await fetch(`${G}/v1beta/${name}`, { headers: { 'x-goog-api-key': key } }).then(r => r.json());
        if (f.state !== 'PROCESSING') break; await new Promise(r => setTimeout(r, 3000));
      }
      if (f.state !== 'ACTIVE') return send(502, { error: f.state === 'PROCESSING' ? 'ai_slow' : 'ai_failed' });
      const prompt = `통합과학 학원 수업 녹음이에요. 학부모님께 보낼 '오늘 배운 내용'을 만들어 주세요.
- 과학 수업 내용만 남겨요. 수업과 상관없는 잡담, 농담, 사적인 이야기, 학생 이름, 칭찬이나 꾸중, 출석·떠드는 학생 지적은 모두 빼요.
- lines: 오늘 배운 개념을 3~6줄로. 한 줄에 한 가지, 학부모님이 읽기 쉬운 짧은 문장(~했어요 말투). 과학 용어는 바른 표기로.
- pages: 수업에서 나간 교재 이름과 쪽 범위 한 줄(예: "오투 통합과학 42~47쪽"). 녹음에서 쪽을 말하지 않았으면 null.${Array.isArray(b.books) && b.books.length ? ` 교재 이름은 되도록 이 목록에 있는 이름으로 적어요: ${b.books.slice(0, 40).map(String).join(', ')}` : ''}
- units: 다룬 단원 이름 1~3개.
- homework: 선생님이 숙제를 말했으면 "책 쪽 범위" 한 줄, 아니면 null.
- empty: 수업 내용이 거의 없는 녹음이면 true.
JSON 하나로만 답해요: {"lines":[],"pages":null,"units":[],"homework":null,"empty":false}`;
      const out = await geminiAny([{ text: prompt }, { file_data: { mime_type: mediaType(f.mimeType || b.mime), file_uri: f.uri } }]);
      return send(200, out || {});
    }
    return res.status(400).json({ error: 'bad_request' });
  } catch (e) {
    if (e.code) return send(e.code === 'ai_quota' ? 429 : 502, { error: e.code });
    console.error(e); return send(500, { error: 'server' });
  }
};
