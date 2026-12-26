-- Comments and photos of a study entry (owner, 26.12.2026): study_entries.note; a comment can stand alone — then given and weight_g are null and
-- note is not null ('' when there are only photos). Photos: photos.owner_type 'study_entry'.
alter table public.study_entries add column if not exists note text;
alter table public.study_entries drop constraint if exists study_entries_note_check;
alter table public.study_entries add constraint study_entries_note_check check (length(note) <= 4000);
alter table public.study_entries drop constraint if exists study_entries_check;
alter table public.study_entries add constraint study_entries_check check (given is not null or weight_g is not null or note is not null);
alter table public.photos drop constraint if exists photos_owner_type_check;
alter table public.photos add constraint photos_owner_type_check check (owner_type in ('record', 'bird', 'species', 'encl', 'drug', 'study_food', 'study_entry'));
create or replace function app.photo_scope() returns trigger language plpgsql set search_path = '' as $$
begin
 case new.owner_type
 when 'bird' then select department into strict new.department from public.collection where id=new.owner_id;
 when 'encl' then select department into strict new.department from public.enclosures where id=new.owner_id;
 when 'record' then select department into strict new.department from public.records where id=new.owner_id;
 when 'drug' then select department into strict new.department from public.drugs where id=new.owner_id;
 when 'study_food' then select department into strict new.department from public.study_foods where id=new.owner_id;
 when 'study_entry' then select department into strict new.department from public.study_entries where id=new.owner_id;
 when 'species' then perform 1 from public.species where id=new.owner_id; if not found then raise check_violation; end if; new.department:=null;
 else raise check_violation; end case;
 return new;
exception when no_data_found then raise check_violation using message='Photo owner unavailable';
end $$;
create or replace function app.drop_owner_photos() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  delete from public.photos p where p.owner_id = old.id
    and p.owner_type = case tg_table_name when 'records' then 'record' when 'collection' then 'bird' when 'enclosures' then 'encl' when 'drugs' then 'drug' when 'study_foods' then 'study_food' when 'study_entries' then 'study_entry' else 'species' end;
  return old;
end $$;
drop trigger if exists study_entries_drop_photos on public.study_entries;
create trigger study_entries_drop_photos after delete on public.study_entries for each row execute function app.drop_owner_photos();
