import { config } from "dotenv";
import { defineConfig } from "drizzle-kit";

// Next.js používa .env.local pre lokálne secrets – načítaj ho ako prvý,
// s fallbackom na .env
config({ path: ".env.local" });
config({ path: ".env" });

export default defineConfig({
  schema: "./db/schema.ts",
  out: "./db/migrations",
  dialect: "postgresql",
  dbCredentials: {
    url: process.env.DATABASE_URL!,
  },
  strict: true,
  verbose: true,
});
