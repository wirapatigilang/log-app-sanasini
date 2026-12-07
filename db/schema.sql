create table if not exists items (
  id serial primary key,
  name text not null,
  unit text not null,                                  -- kg, liter, pcs, ...
  area text not null check (area in ('bar', 'kitchen')),
  min_stock numeric not null default 0 check (min_stock >= 0),
  unique (name, area)
);

-- Stock is never stored: current stock = sum(qty) per item, so it cannot drift.
create table if not exists movements (
  id serial primary key,
  item_id int not null references items(id),
  qty numeric not null check (qty <> 0),               -- positive = in, negative = out
  day date not null default current_date,
  note text,
  created_at timestamptz not null default now()
);
create index if not exists movements_item_id on movements(item_id);

create or replace view stock as
select i.*, coalesce(sum(m.qty), 0) as current_stock
from items i left join movements m on m.item_id = i.id
group by i.id;
