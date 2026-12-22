// 웹 푸시 서명 키. 학부모 알림(push.js)과 선생님 밤 정리(nightly.js)가 같은 키를 써요.
const crypto = require('crypto');
module.exports = function vapid(){
  const seed = process.env.VAPID_SEED || process.env.GEMINI_API_KEY;
  if (!seed) return null;
  const ecdh = crypto.createECDH('prime256v1');
  ecdh.setPrivateKey(crypto.createHmac('sha256', seed).update('s-science-vapid-1').digest());
  const b64 = b => b.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return { publicKey: b64(ecdh.getPublicKey()), privateKey: b64(ecdh.getPrivateKey()) };
};
