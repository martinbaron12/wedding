import { config } from "dotenv";
import { neon } from "@neondatabase/serverless";

import { databaseUrl } from "./url";

config({ path: ".env.local" });
config({ path: ".env" });

const sql = neon(databaseUrl());

async function main() {
  console.log("\n=== typy stĺpcov v guests ===");
  const cols = await sql`
    SELECT column_name, data_type, udt_name, column_default, is_nullable
    FROM information_schema.columns
    WHERE table_name = 'guests'
    ORDER BY ordinal_position;
  `;
  console.table(cols);

  console.log("\n=== enum typy v DB ===");
  const enums = await sql`
    SELECT t.typname, e.enumlabel
    FROM pg_type t
    JOIN pg_enum e ON t.oid = e.enumtypid
    WHERE t.typname IN ('attendance_status', 'accommodation_status')
    ORDER BY t.typname, e.enumsortorder;
  `;
  console.table(enums);

  console.log("\n=== aplikované drizzle migrácie ===");
  try {
    const migs = await sql`
      SELECT id, hash, created_at
      FROM drizzle.__drizzle_migrations
      ORDER BY id;
    `;
    console.table(migs);
  } catch {
    console.log("(drizzle.__drizzle_migrations tabuľka neexistuje – nič nebolo commit-nuté)");
  }

  console.log("\n=== počet riadkov v guests ===");
  const count = await sql`SELECT count(*)::int as cnt FROM guests;`;
  console.log(count);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
