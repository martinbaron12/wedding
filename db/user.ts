import { config } from "dotenv";
import { createInterface } from "node:readline";
import { parseArgs } from "node:util";

/**
 * Pridá používateľa do svadby (a ak účet ešte neexistuje, založí ho).
 *
 *   npm run user:add -- --email meno@example.com --wedding peta-mato [--role owner|admin|dj] [--name "Meno"]
 *   npm run user:add:prod -- ...   (to isté na produkčnej DB)
 *   npm run user:add -- --email meno@example.com --reset-password
 *                                  (nové heslo pre existujúci účet, odhlási ho všade)
 *
 * Heslo sa pri novom účte pýta skryto v termináli (alebo z env
 * NEW_USER_PASSWORD pre automatizáciu), nikdy nie ako argument.
 */
config({ path: ".env.local", quiet: true });
config({ path: ".env", quiet: true });

function askHidden(question: string): Promise<string> {
  const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
  const output = rl as unknown as { _writeToOutput: (s: string) => void };
  let muted = false;
  output._writeToOutput = (s) => {
    if (!muted || s.includes("\n")) process.stdout.write(muted ? "\n" : s);
  };
  return new Promise((resolve) => {
    rl.question(question, (answer) => {
      rl.close();
      resolve(answer);
    });
    muted = true;
  });
}

async function main() {
  const { values } = parseArgs({
    options: {
      email: { type: "string" },
      wedding: { type: "string" },
      role: { type: "string", default: "owner" },
      name: { type: "string", default: "" },
      "reset-password": { type: "boolean", default: false },
    },
  });
  const email = values.email?.trim().toLowerCase();
  const role = values.role as "owner" | "admin" | "dj";
  if (email && values["reset-password"]) return resetPassword(email);
  if (!email || !values.wedding || !["owner", "admin", "dj"].includes(role)) {
    throw new Error("Použitie: --email <e-mail> --wedding <slug> [--role owner|admin|dj] [--name <meno>]");
  }

  const { eq } = await import("drizzle-orm");
  const { db } = await import("./index");
  const { users, weddingMembers, weddings } = await import("./schema");
  const { databaseLabel } = await import("./url");
  const { hashPassword } = await import("../app/lib/password");

  console.log(`Databáza: ${databaseLabel()}`);
  const [wedding] = await db.select().from(weddings).where(eq(weddings.slug, values.wedding));
  if (!wedding) throw new Error(`Svadba „${values.wedding}" neexistuje.`);

  let [user] = await db.select().from(users).where(eq(users.email, email));
  if (user) {
    console.log(`Účet ${email} už existuje — iba ho pridám do svadby.`);
  } else {
    const password = await askNewPassword(email);
    [user] = await db
      .insert(users)
      .values({ email, name: values.name, passwordHash: await hashPassword(password) })
      .returning();
    console.log(`Založený účet ${email}.`);
  }

  await db
    .insert(weddingMembers)
    .values({ weddingId: wedding.id, userId: user.id, role })
    .onConflictDoUpdate({
      target: [weddingMembers.weddingId, weddingMembers.userId],
      set: { role },
    });
  console.log(`✅ ${email} je ${role} svadby „${wedding.name}" (${wedding.slug}).`);
  process.exit(0);
}

async function askNewPassword(email: string): Promise<string> {
  const { passwordProblem } = await import("../app/lib/password");
  const password = process.env.NEW_USER_PASSWORD ?? (await askHidden(`Heslo pre ${email}: `));
  const problem = passwordProblem(password);
  if (problem) throw new Error(problem);
  if (!process.env.NEW_USER_PASSWORD && (await askHidden("Zopakuj heslo: ")) !== password) {
    throw new Error("Heslá sa nezhodujú.");
  }
  return password;
}

async function resetPassword(email: string) {
  const { eq } = await import("drizzle-orm");
  const { db } = await import("./index");
  const { sessions, users } = await import("./schema");
  const { databaseLabel } = await import("./url");
  const { hashPassword } = await import("../app/lib/password");

  console.log(`Databáza: ${databaseLabel()}`);
  const [user] = await db.select().from(users).where(eq(users.email, email));
  if (!user) throw new Error(`Účet ${email} neexistuje.`);

  const passwordHash = await hashPassword(await askNewPassword(email));
  await db.update(users).set({ passwordHash }).where(eq(users.id, user.id));
  await db.delete(sessions).where(eq(sessions.userId, user.id));
  console.log(`✅ Heslo pre ${email} zmenené, staré prihlásenia zrušené.`);
  process.exit(0);
}

main().catch((err) => {
  console.error(`❌ ${err instanceof Error ? err.message : err}`);
  process.exit(1);
});
