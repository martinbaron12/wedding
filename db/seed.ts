import { config } from "dotenv";
import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";

import { guests, type NewGuest } from "./schema";
import { databaseUrl } from "./url";

config({ path: ".env.local" });
config({ path: ".env" });

const sql = neon(databaseUrl());
const db = drizzle(sql);

const NAMES = [
  "matka",
  "filip",
  "otec",
  "starka kp",
  "krstna",
  "krstny",
  "kubo",
  "riško",
  "andy?",
  "ujo palo",
  "katka",
  "sofia",
  "terezka",
  "michal",
  "ujo peto",
  "teta hanka",
  "ondro",
  "kika",
  "david",
  "julka",
  "evka",
  "jožko",
  "juraj",
  "valentina",
  "ujo jaro",
  "teta ivetka",
  "romanka",
  "janko",
  "sara",
  "adam",
  "samko",
  "tamara",
  "petka",
  "mirko",
  "melanka",
  "agatka",
  "starka durcina",
  "janko",
  "ujo jaro",
  "martina",
  "lubos?",
  "gabika?",
  "vanesa?",
  "pato?",
];

async function main() {
  console.log(`⏳ Vkladám ${NAMES.length} hostí s invitationId="0" a default hodnotami...`);

  const rows: NewGuest[] = NAMES.map((name) => ({
    invitationId: "0",
    name,
    // ostatné polia (attendance='pending', accommodation=null,
    //  intolerances=[], dietNote='', song='', message='',
    //  submitted=false, submitted_at=null, edited_at=null)
    //  sa nastavia z DB defaultov
  }));

  const inserted = await db.insert(guests).values(rows).returning({
    id: guests.id,
    name: guests.name,
  });

  console.log(`✅ Vložených ${inserted.length} riadkov:`);
  console.table(inserted);
  process.exit(0);
}

main().catch((err) => {
  console.error("❌ Chyba pri vkladaní:");
  console.error(err);
  process.exit(1);
});
