-- Identity sequences on the preview copy start at 1 after rows are copied with their ids.
do $$
declare
  r record;
  seq text;
begin
  for r in
    select table_name
    from information_schema.columns
    where table_schema = 'preview' and column_name = 'id'
  loop
    seq := pg_get_serial_sequence('preview.' || r.table_name, 'id');
    if seq is not null then
      execute format(
        'select setval(%L, greatest((select coalesce(max(id), 1) from preview.%I), 1))',
        seq, r.table_name
      );
    end if;
  end loop;
end $$;

insert into pages (slug, title, section, summary, body)
values (
  'about/impact/alumni',
  'Alumni by year',
  'about',
  'Public notes for the classes of 2003 through 2025.',
  $alumni$
Each year below is a public note. It names a championship season when the club has published one. It does not name athletes, colleges, or families.

The class of 2026 is the current graduating class. Add a note for a year from the admin portal when the club wants it public.
$alumni$
)
on conflict (slug) do nothing;

insert into preview.pages (slug, title, section, summary, body)
select slug, title, section, summary, body
from public.pages
where slug = 'about/impact/alumni'
  and not exists (select 1 from preview.pages where slug = 'about/impact/alumni');
