-- 26 쓰기 어려운 단답은 사진으로: 화학 반응식·화학식(숫자 붙은 것, 아래 첨자), 화살표, 이온(+/-), 등호·수식은 '답 적기' 칸 없이 푼 쪽을 찍어 선생님이 확인해요.
--    '답 적기' 칸은 용어·숫자·단위 같은 짧은 답에만 나와요. '중등 과학' 반 이름을 '중3 과학'으로 (반 링크·QR은 그대로).
-- 25_short_answer.sql 다음에 한 번 실행하세요. 다시 실행해도 괜찮아요.

create or replace function _atype(p_answer text, p_kind text) returns text language sql immutable as $$
  select case when p_kind = 'essay' then 's'
    when a ~ '^[1-5]$' then 'c'
    when a ~ '^[1-9](,[1-9])*$' then 'm'
    when a ~ '^[ㄱㄴㄷㄹㅁㅂ](,?[ㄱㄴㄷㄹㅁㅂ])*$' then 'g'
    when a ~ '^(([⑴⑵⑶⑷⑸⑹⑺⑻⑼⑽]|\(\d+\))?[OX◯○〇×✕],?)+$' then 'x' || length(_ox(a))
    -- 쓰기 어려운 답: 화학식(원소 기호 뒤 숫자·첨자), 화살표, 이온 부호, 등호, 곱·거듭제곱·근호 같은 수식
    when a ~ '(^|[^a-z])[A-Z][a-z]?[0-9₀-₉]|[₀-₉⁰-⁹⁺⁻¹²³]|→|⟶|⇌|->|<-|=|[A-Za-z)][+\-]|[+\-][A-Za-z(]|[×÷√^π∝Δ]' then 's'
    when char_length(a) between 1 and 20 and a !~ '[⑴⑵⑶⑷⑸⑹⑺⑻⑼⑽㉠㉡㉢㉣㉤㉥㉦①②③④⑤⑥⑦⑧⑨⑩…~]|[A-Za-z가-힣)]\s*[:：]|\((가|나|다|라|마|\d)\)|^[A-Za-z가-힣]\s*[-‑:]|[=＝]$|^[+\-]$|[ㄱㄴㄷㄹㅁㅂ],'
      then 'w'
    else 's' end
  from (select regexp_replace(coalesce(p_answer, ''), '\s', '', 'g') a) q;
$$;

update classes set name = '중3 과학' where id = 7 and name = '중등 과학';
