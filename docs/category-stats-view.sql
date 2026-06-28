create or replace view public.category_stats as
select
  c.id as category_id,
  c.name as category_name,
  count(t.id) as total_count,
  count(t.id) filter (where t.checked) as completed_count,
  count(t.id) filter (where not t.checked) as remaining_count,
  round(
    avg(t.completed_at::date - t.target_date) filter (
      where t.checked and t.completed_at is not null and t.target_date is not null
    ),
    1
  ) as avg_speed_days
from public.categories c
left join public.todos t on t.category_id = c.id
group by c.id, c.name;
