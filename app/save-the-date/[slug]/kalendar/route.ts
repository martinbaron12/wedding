import { currentOrigin, isPlatformHost } from "@/app/lib/wedding";

import { namesText } from "@/app/odpocet/lib/designs";
import { CONTENT } from "@/app/odpocet/lib/i18n";
import { countdownData, getCountdown } from "@/app/odpocet/lib/server";

function esc(text: string): string {
  return text.replace(/\\/g, "\\\\").replace(/;/g, "\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
}

function utc(d: Date): string {
  return d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

/** Udalosť do kalendára (Apple, Outlook) — .ics. */
export async function GET(_request: Request, ctx: RouteContext<"/save-the-date/[slug]/kalendar">) {
  if (!(await isPlatformHost())) return new Response("Not found", { status: 404 });
  const { slug } = await ctx.params;
  const row = await getCountdown(slug);
  if (!row) return new Response("Not found", { status: 404 });
  const data = countdownData(row);
  const url = `${await currentOrigin()}/save-the-date/${slug}`;
  const title = `${CONTENT[data.lang].wedding}: ${namesText(data)}`;

  let when: string[];
  if (data.time) {
    const start = row.eventAt;
    const end = new Date(start.getTime() + 10 * 3_600_000);
    when = [`DTSTART:${utc(start)}`, `DTEND:${utc(end)}`];
  } else {
    const [y, m, d] = data.date.split("-").map(Number);
    const next = new Date(Date.UTC(y, m - 1, d + 1)).toISOString().slice(0, 10).replace(/-/g, "");
    when = [`DTSTART;VALUE=DATE:${data.date.replace(/-/g, "")}`, `DTEND;VALUE=DATE:${next}`];
  }

  const ics = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//weddingo//odpocet//SK",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:odpocet-${row.id}@${new URL(url).hostname}`,
    `DTSTAMP:${utc(new Date())}`,
    ...when,
    `SUMMARY:${esc(title)}`,
    data.place ? `LOCATION:${esc(data.place)}` : "",
    `DESCRIPTION:${esc(`${data.message ? `${data.message}\n\n` : ""}${url}`)}`,
    `URL:${url}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ]
    .filter(Boolean)
    .join("\r\n");

  return new Response(ics, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="${slug}.ics"`,
    },
  });
}
