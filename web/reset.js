import { sb } from './api.js';

const $ = id => document.getElementById(id);
// getSession 은 메일 링크 주소에 담긴 로그인 정보를 읽은 뒤에 답해요
const { data } = await sb.auth.getSession();
if (data.session?.user?.email) {   // 학생 화면의 익명 로그인은 이메일이 없어요
  $('msg').textContent = '앞으로 쓸 비밀번호를 정해 주세요.';
  $('em').value = data.session.user.email || '';
  $('rform').hidden = false;
} else $('msg').textContent = '링크가 만료됐거나 이미 쓴 링크예요. 선생님 화면에서 "비밀번호를 잊었어요"를 다시 눌러 주세요.';

$('rform').addEventListener('submit', async e => {
  e.preventDefault(); $('rerr').textContent = '';
  const pw = $('p1').value, btn = e.target.querySelector('button');
  if (pw.length < 8) { $('rerr').textContent = '8자 이상으로 정해 주세요.'; return; }
  if (pw !== $('p2').value) { $('rerr').textContent = '두 칸의 비밀번호가 서로 달라요.'; return; }
  btn.disabled = true;
  const { error } = await sb.auth.updateUser({ password: pw });
  btn.disabled = false;
  if (error) {
    $('rerr').textContent = error.code === 'same_password' ? '지금 쓰고 있는 비밀번호예요. 바꾸지 않아도 이 비밀번호로 들어갈 수 있어요.'
      : error.code === 'weak_password' ? '너무 쉬운 비밀번호예요. 영문과 숫자를 섞어 더 길게 정해 주세요.'
      : '저장하지 못했어요. 잠시 뒤 다시 눌러 주세요.';
    return;
  }
  location.replace('teacher');
});
