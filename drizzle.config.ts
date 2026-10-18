import { config } from "dotenv";
import { defineConfig } from "drizzle-kit";

import { databaseUrl } from "./db/url";

// Next.js používa .env.local pre lokálne secrets – načítaj ho ako prvý,
// s fallbackom na .env
config({ path: ".env.local" });
config({ path: ".env" });

export default defineConfig({
  schema: "./db/schema.ts",
  out: "./db/migrations",
  dialect: "postgresql",
  dbCredentials: {
    url: databaseUrl(),
  },
  strict: true,
  verbose: true,
});
