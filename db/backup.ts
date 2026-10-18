import { config } from "dotenv";
import { writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { neon } from "@neondatabase/serverless";

import { databaseLabel, databaseUrl } from "./url";

// Záloha všetkých tabuliek do JSON súborov: `npx tsx db/backup.ts <priečinok>`
config({ path: ".env.local" });
config({ path: ".env" });

const sql = neon(databaseUrl());

async function main() {
  const dir = process.argv[2] ?? `backup-${Date.now()}`;
  mkdirSync(dir, { recursive: true });
  const tables = await sql`
    SELECT table_name FROM information_schema.tables
    WHERE table_schema = 'public' AND table_type = 'BASE TABLE'
    ORDER BY table_name`;
  for (const { table_name } of tables) {
    const rows = await sql.query(`SELECT * FROM "${table_name}"`);
    writeFileSync(join(dir, `${table_name}.json`), JSON.stringify(rows, null, 2));
    console.log(`${table_name}: ${rows.length}`);
  }
  console.log(`✅ Záloha ${databaseLabel()} v ${dir}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
