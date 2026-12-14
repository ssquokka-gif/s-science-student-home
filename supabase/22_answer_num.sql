-- 22 정답표 문항 번호 모양 맞추기: "01" → "1" (채점은 앞의 0을 뺀 번호로 찾아서, "01"로 저장되면 정답을 못 찾아요)
-- 앞으로 어떤 길로 넣어도 저장할 때 자동으로 바뀌어요. 한 번 실행하세요. 다시 실행해도 괜찮아요.
create or replace function _bank_num() returns trigger language plpgsql set search_path = public as $$
begin new.num := coalesce(_qn(new.num), new.num); return new; end $$;
drop trigger if exists answer_bank_num on answer_bank;
create trigger answer_bank_num before insert or update of num on answer_bank for each row execute function _bank_num();
update answer_bank set num = _qn(num) where _qn(num) is not null and num <> _qn(num);
select count(*) as 남은_것 from answer_bank where _qn(num) is not null and num <> _qn(num);
