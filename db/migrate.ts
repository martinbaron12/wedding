import { config } from "dotenv";
import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import { migrate } from "drizzle-orm/neon-http/migrator";

// Načítaj env premenné (najprv .env.local, potom .env)
config({ path: ".env.local" });
config({ path: ".env" });

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error("DATABASE_URL nie je nastavená v .env.local");
}

async function main() {
  const sql = neon(connectionString!);
  const db = drizzle(sql);

  console.log("⏳ Spúšťam migrácie...");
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
