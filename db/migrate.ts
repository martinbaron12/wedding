import { config } from "dotenv";
import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import { migrate } from "drizzle-orm/neon-http/migrator";

import { databaseLabel, databaseUrl } from "./url";

// Načítaj env premenné (najprv .env.local, potom .env)
config({ path: ".env.local" });
config({ path: ".env" });

async function main() {
  const sql = neon(databaseUrl());
  const db = drizzle(sql);

  console.log(`⏳ Spúšťam migrácie na ${databaseLabel()}...`);
  const start = Date.now();

  await migrate(db, { migrationsFolder: "./db/migrations" });

  console.log(`✅ Migrácie hotové za ${Date.now() - start}ms`);
  process.exit(0);
}

main().catch((err) => {
  console.error("❌ Chyba pri migrácii:");
  console.error(err);
  process.exit(1);
});
