import { sql } from "drizzle-orm";

import { db } from "@/db";

/**
 * Metriky Save the Date / odpočtu pre platformový admin (/admin).
 * Všetko sa počíta priamo z tabuľky `countdowns`; dni sú v slovenskom čase.
 */

const TZ = "Europe/Bratislava";

export type Summary = {
  total: number;
  std: number;
  countdown: number;
  d1: number;
  d7: number;
  d30: number;
  template: number;
  blocks: number;
  canvas: number;
  photo: number;
  edited: number;
  views: number;
  viewed: number;
  upcoming: number;
  /** Interné (admin) odkazy, ktoré sa do čísel nerátajú. */
  internal: number;
};

export type DayRow = { day: string; std: number; countdown: number };
export type CountRow = { key: string; count: number };
export type LinkRow = { slug: string; name1: string; name2: string; kind: string; mode: string; views: number; createdAt: string; eventAt: string };

const num = (v: unknown) => Number(v ?? 0);

/** Režim návrhu: šablóna / bloky / plagát. */
const MODE = sql`coalesce(data->'custom'->>'type', 'template')`;
const IS_STD = sql`(data->>'kind') = 'save-the-date'`;

export async function getSummary(): Promise<Summary> {
  const { rows } = await db.execute<Record<string, unknown>>(sql`
    select
      count(*) as total,
      count(*) filter (where ${IS_STD}) as std,
      count(*) filter (where created_at > now() - interval '1 day') as d1,
      count(*) filter (where created_at > now() - interval '7 days') as d7,
      count(*) filter (where created_at > now() - interval '30 days') as d30,
      count(*) filter (where ${MODE} = 'template') as template,
      count(*) filter (where ${MODE} = 'blocks') as blocks,
      count(*) filter (where ${MODE} = 'canvas') as canvas,
      count(*) filter (where image_url is not null) as photo,
      count(*) filter (where updated_at > created_at + interval '1 minute') as edited,
      coalesce(sum(views), 0) as views,
      count(*) filter (where views > 0) as viewed,
      count(*) filter (where event_at > now()) as upcoming
    from countdowns
    where not internal
  `);
  const hidden = await db.execute<Record<string, unknown>>(sql`select count(*) as n from countdowns where internal`);
  const r = rows[0] ?? {};
  const total = num(r.total);
  const std = num(r.std);
  return {
    total,
    std,
    countdown: total - std,
    d1: num(r.d1),
    d7: num(r.d7),
    d30: num(r.d30),
    template: num(r.template),
    blocks: num(r.blocks),
    canvas: num(r.canvas),
    photo: num(r.photo),
    edited: num(r.edited),
    views: num(r.views),
    viewed: num(r.viewed),
    upcoming: num(r.upcoming),
    internal: num(hidden.rows[0]?.n),
  };
}

/** Počet vytvorených za každý deň posledných `days` dní (aj dni s nulou). */
export async function getDaily(days: number): Promise<DayRow[]> {
  const { rows } = await db.execute<Record<string, unknown>>(sql`
    with d as (
      select generate_series(
        (now() at time zone ${TZ})::date - ${days - 1}::int,
        (now() at time zone ${TZ})::date,
        interval '1 day'
      )::date as day
    )
    select
      to_char(d.day, 'YYYY-MM-DD') as day,
      count(c.id) filter (where (c.data->>'kind') = 'save-the-date') as std,
      count(c.id) filter (where coalesce(c.data->>'kind', '') <> 'save-the-date') as countdown
    from d
    left join countdowns c on (c.created_at at time zone ${TZ})::date = d.day and not c.internal
    group by d.day
    order by d.day
  `);
  return rows.map((r) => ({ day: String(r.day), std: num(r.std), countdown: num(r.countdown) }));
}

async function countBy(expr: ReturnType<typeof sql>, where = sql`true`, limit = 10): Promise<CountRow[]> {
  const { rows } = await db.execute<Record<string, unknown>>(sql`
    select coalesce(${expr}, '—') as key, count(*) as count
    from countdowns
    where not internal and ${where}
    group by 1
    order by 2 desc, 1
    limit ${limit}
  `);
  return rows.map((r) => ({ key: String(r.key), count: num(r.count) }));
}

/** Najpoužívanejšie šablóny (iba návrhy zo šablóny). */
export const getTopTemplates = () => countBy(sql`data->>'template'`, sql`${MODE} = 'template'`, 10);
export const getLangs = () => countBy(sql`data->>'lang'`, sql`true`, 12);

function toLinks(rows: Record<string, unknown>[]): LinkRow[] {
  return rows.map((r) => ({
    slug: String(r.slug),
    name1: String(r.name1 ?? ""),
    name2: String(r.name2 ?? ""),
    kind: String(r.kind ?? "countdown"),
    mode: String(r.mode ?? "template"),
    views: num(r.views),
    createdAt: new Date(String(r.created_at)).toISOString(),
    eventAt: new Date(String(r.event_at)).toISOString(),
  }));
}

const LINK_COLS = sql`slug, data->>'name1' as name1, data->>'name2' as name2, data->>'kind' as kind, ${MODE} as mode, views, created_at, event_at`;

export async function getTopViewed(): Promise<LinkRow[]> {
  const { rows } = await db.execute<Record<string, unknown>>(sql`select ${LINK_COLS} from countdowns where not internal and views > 0 order by views desc, created_at desc limit 10`);
  return toLinks(rows);
}

export async function getRecent(): Promise<LinkRow[]> {
  const { rows } = await db.execute<Record<string, unknown>>(sql`select ${LINK_COLS} from countdowns where not internal order by created_at desc limit 10`);
  return toLinks(rows);
}

export async function getUpcoming(): Promise<LinkRow[]> {
  const { rows } = await db.execute<Record<string, unknown>>(
    sql`select ${LINK_COLS} from countdowns where not internal and event_at > now() and event_at < now() + interval '30 days' order by event_at limit 10`,
  );
  return toLinks(rows);
}

/** Interné odkazy (vytvorené adminom alebo skryté ručne). */
export async function getInternal(): Promise<LinkRow[]> {
  const { rows } = await db.execute<Record<string, unknown>>(sql`select ${LINK_COLS} from countdowns where internal order by created_at desc limit 50`);
  return toLinks(rows);
}
