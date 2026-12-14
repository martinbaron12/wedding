import { sql } from "drizzle-orm";
import {
  pgEnum,
  pgTable,
  serial,
  text,
  varchar,
  boolean,
  jsonb,
  timestamp,
  date,
  integer,
  real,
  uniqueIndex,
  index,
  check,
  primaryKey,
  type AnyPgColumn,
} from "drizzle-orm/pg-core";

/**
 * Svadby (tenanti). Každý riadok v ostatných tabuľkách patrí práve jednej
 * svadbe cez `wedding_id`. Ktorá svadba sa zobrazuje, určuje host
 * (subdoména), viď app/lib/wedding.ts. Svadba s id = 1 je pôvodná
 * (Peťka & Maťko), vložila ju migrácia 0019.
 */
export const weddings = pgTable("weddings", {
  id: serial("id").primaryKey(),
  /** Časť adresy (subdoména / cesta), napr. `peta-mato`. */
  slug: varchar("slug", { length: 63 }).notNull().unique(),
  name: varchar("name", { length: 255 }).notNull(),
  /**
   * Heslo pre DJ-a (scrypt hash, app/lib/password.ts) — DJ nemá účet,
   * prihlási sa iba týmto heslom na /music. NULL = DJ prístup vypnutý.
   */
  djPasswordHash: text("dj_password_hash"),
  /**
   * Tajný kľúč v QR odkaze na nahrávanie fotiek (`/fotky?k=…`) — kto ho má,
   * nahrá fotky aj bez kódu z pozvánky. Vytvorí sa pri prvom zobrazení
   * v admine, zmenou sa starý QR kód zneplatní.
   */
  photoKey: varchar("photo_key", { length: 32 }),
  /**
   * Kedy bola stránka zaplatená (Stripe Checkout, app/lib/billing.ts).
   * NULL = nezaplatená: pri zapnutom predaji (SELLING_ENABLED) ju vidia
   * iba členovia svadby, hostia vidia „Stránka sa pripravuje“.
   * Svadby spred zavedenia platieb označila migrácia 0026 ako zaplatené.
   */
  paidAt: timestamp("paid_at", { withTimezone: true }),
  /** Stripe Checkout Session, ktorou bola svadba zaplatená (na dohľadanie platby). */
  stripeSessionId: varchar("stripe_session_id", { length: 255 }),
  /**
   * Skrytá pre verejnosť (prepínač v /nastavenia) — hostia vidia
   * „Stránka sa pripravuje“ aj pri zaplatenej svadbe, členovia všetko.
   */
  hidden: boolean("hidden").notNull().default(false),
  /**
   * Dátum svadby (YYYY-MM-DD) — z neho checklist (/checklist) počíta
   * termíny úloh a odpočet. NULL = ešte nezadaný.
   */
  weddingDate: date("wedding_date", { mode: "string" }),
  /** Celkový rozpočet svadby v centoch (/rozpocet). NULL = nezadaný. */
  budgetTotal: integer("budget_total"),
  /**
   * Vlastné fázy checklistu (názov, termín, ikonka). NULL = predvolené
   * fázy z app/lib/checklist.ts.
   */
  checklistPhases: jsonb("checklist_phases").$type<ChecklistPhase[]>(),
  /**
   * Vlastné kategórie checklistu a rozpočtu. NULL = predvolené z
   * app/lib/checklist.ts.
   */
  categories: jsonb("categories").$type<ChecklistCategoryDef[]>(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type Wedding = typeof weddings.$inferSelect;
export type NewWedding = typeof weddings.$inferInsert;

/**
 * Stĺpec `wedding_id` — zmazaním svadby sa zmažú aj všetky jej dáta.
 * Zámerne bez defaultu: každý zápis musí svadbu uviesť (TypeScript to
 * vynúti pri `insert`), filtrovanie pri čítaní/úprave rieši app/lib/auth.ts
 * (`requireAdmin`) a app/lib/wedding.ts (`requireWedding`).
 */
const weddingId = () =>
  integer("wedding_id")
    .notNull()
    .references((): AnyPgColumn => weddings.id, { onDelete: "cascade" });

/**
 * Postgres enums — dávajú DB-level validáciu (nie len TS)
 * a peknú introspekciu v nástrojoch ako Drizzle Studio / pgAdmin.
 */
export const attendanceStatusEnum = pgEnum("attendance_status", [
  "pending",
  "yes",
  "no",
  "unsure",
]);

export const accommodationStatusEnum = pgEnum("accommodation_status", [
  "yes",
  "no",
  "unsure",
]);

/**
 * Kategórie hostí — na admin organizáciu a farebné odlíšenie v tabuľke.
 */
export const guestCategoryEnum = pgEnum("guest_category", [
  "bride_family",
  "groom_family",
  "bridesmaids",
  "groomsmen",
  "friends",
]);

/**
 * Kategórie hostí — každá svadba si ich nastaví sama (názov, farba,
 * poradie). Farba je kľúč z palety v app/guests/categories.ts.
 */
export const guestCategories = pgTable(
  "guest_categories",
  {
    id: serial("id").primaryKey(),
    weddingId: weddingId(),
    label: varchar("label", { length: 60 }).notNull(),
    color: varchar("color", { length: 20 }).notNull(),
    orderIndex: integer("order_index").notNull().default(0),
  },
  (t) => [index("guest_categories_wedding_idx").on(t.weddingId)],
);

/**
 * Hostia (jeden riadok = jeden človek na pozvánke).
 */
export const guests = pgTable("guests", {
  id: serial("id").primaryKey(),
  weddingId: weddingId(),
  invitationId: varchar("invitation_id", { length: 32 }).notNull(),
  name: varchar("name", { length: 255 }).notNull(),
  attendance: attendanceStatusEnum("attendance").notNull().default("pending"),
  accommodation: accommodationStatusEnum("accommodation"),
  intolerances: jsonb("intolerances").$type<string[]>().notNull().default([]),
  dietNote: text("diet_note").notNull().default(""),
  song: text("song").notNull().default(""),
  message: text("message").notNull().default(""),
  /** Odpovede na vlastné otázky z formulára (app/lib/rsvp-form.ts → CustomAnswers). */
  customAnswers: jsonb("custom_answers")
    .$type<Record<string, { label: string; value: string | string[] }>>()
    .notNull()
    .default({}),
  submitted: boolean("submitted").notNull().default(false),
  submittedAt: timestamp("submitted_at", { withTimezone: true }),
  editedAt: timestamp("edited_at", { withTimezone: true }),
  /**
   * ZASTARANÉ — pevné kategórie spred 0024. Appka ich už nečíta ani
   * nepíše (viď `categoryId`); stĺpec ostáva, kým beží staršie nasadenie,
   * zmaže ho ďalšia migrácia.
   */
  category: guestCategoryEnum("category"),
  /**
   * ZASTARANÉ — jedna kategória spred 0028 (nahradil `categoryIds`).
   * Appka ju už nečíta ani nepíše; stĺpec ostáva, kým beží staršie
   * nasadenie, zmaže ho ďalšia migrácia.
   */
  categoryId: integer("category_id").references((): AnyPgColumn => guestCategories.id, {
    onDelete: "set null",
  }),
  /**
   * Kategórie hosťa (môže byť vo viacerých) — ID z `guest_categories`
   * tejto svadby. Prázdne = bez kategórie. Pole nemá FK, preto zmazanie
   * kategórie jej ID z hostí odoberie samo (app/actions/guest-categories.ts).
   */
  categoryIds: integer("category_ids").array().notNull().default(sql`'{}'::integer[]`),
  /**
   * Poradie hosťa v admin tabuľke (drag & drop reordering).
   * Menšie číslo = vyššie v zozname.
   */
  orderIndex: integer("order_index").notNull().default(0),
  /**
   * Admin flag: či ide o dieťa (napr. iné menu / catering, bez alkoholu…).
   * Nastavuje iba admin, hosťovi sa toto pole na RSVP nezobrazuje.
   */
  isChild: boolean("is_child").notNull().default(false),
  /**
   * Priradenie hosťa k stolu na svadobnej hostine (zasadací poriadok).
   * Nullable — nepriradený hosť = pool „Nezasadení" v /seating.
   * ON DELETE SET NULL — keď admin zmaže stôl, hostia sa vrátia do poolu.
   */
  seatingTableId: integer("seating_table_id").references(
    (): AnyPgColumn => seatingTables.id,
    { onDelete: "set null" },
  ),
  /**
   * Poradie hosťa v rámci jeho aktuálneho seating kontajneru
   * (buď konkrétneho stola, alebo poolu „Nezasadení"). Menšie číslo =
   * skôr v poradí. Používa sa na drag & drop reordering chip-ov
   * v /seating stránke.
   *
   * Prečo nie je unique na (seatingTableId, seatingOrderIndex)?
   *  - počas optimistických updateov by uniqueness dočasne kolidovala
   *  - reorder robíme atomicky cez CASE update, kolízie nevznikajú
   *  - "poradie v skupine" je čisto UI shape, nie identita
   */
  seatingOrderIndex: integer("seating_order_index").notNull().default(0),
});

/**
 * Pozvánky (jeden riadok = jedna rodina / jeden inviteCode).
 */
export const invitations = pgTable(
  "invitations",
  {
    id: serial("id").primaryKey(),
    weddingId: weddingId(),
    inviteCode: varchar("invite_code", { length: 32 }).notNull(),
    name: varchar("name", { length: 255 }).notNull(),
    /**
     * Admin flag: či sme fyzicky doručili pozvánku rodine / skupine.
     * Prirodzene patrí sem (nie na hosťa) — jedna pozvánka = jedno doručenie,
     * bez ohľadu na to, koľko ľudí je na nej podpísaných.
     * Nesúvisí s `guests.submitted`, ktoré nastavuje sám hosť pri RSVP.
     */
    invitationSent: boolean("invitation_sent").notNull().default(false),
    /**
     * Ako pozvánku doručíme — kľúč z DELIVERY_METHODS (app/lib/visits.ts):
     * "personal" (osobne, plánuje sa na /invitations/navstevy), "phone", "post", "online", "" = nerozhodnuté.
     */
    delivery: varchar("delivery", { length: 10 }).notNull().default(""),
    /** Adresa návštevy (ulica, číslo). */
    address: text("address").notNull().default(""),
    city: varchar("city", { length: 120 }).notNull().default(""),
    /** Poloha na mape (z vyhľadania adresy alebo kliknutia na mapu). */
    lat: real("lat"),
    lng: real("lng"),
    /** Telefón na dohodnutie návštevy. */
    phone: varchar("phone", { length: 40 }).notNull().default(""),
    /** Plánovaná návšteva — dátum (YYYY-MM-DD) a čas (HH:MM, "" = bez času). */
    visitDate: date("visit_date", { mode: "string" }),
    visitTime: varchar("visit_time", { length: 5 }).notNull().default(""),
    /** Poznámky k pozvánke / z návštevy (čo sme sa dozvedeli). */
    visitNote: text("visit_note").notNull().default(""),
  },
  (t) => [uniqueIndex("invitations_wedding_code_uniq").on(t.weddingId, t.inviteCode)],
);

/**
 * TypeScript typy odvodené z enum-ov — importuj ich v UI/API,
 * aby si na jednom mieste kontroloval hodnoty.
 *
 * Napr.:  import type { AttendanceStatus } from "@/db/schema";
 */
export type AttendanceStatus = (typeof attendanceStatusEnum.enumValues)[number];
export type AccommodationStatus =
  (typeof accommodationStatusEnum.enumValues)[number];
export type GuestCategory = (typeof guestCategoryEnum.enumValues)[number];

// Row / insert typy pre tabuľky
export type Guest = typeof guests.$inferSelect;
export type NewGuest = typeof guests.$inferInsert;
export type GuestCategoryRow = typeof guestCategories.$inferSelect;
export type Invitation = typeof invitations.$inferSelect;
export type NewInvitation = typeof invitations.$inferInsert;

/**
 * Stav pesničky vo verejnom playliste (/music).
 *  - queued   – čaká vo fronte, hlasovaním sa jej zvyšuje priorita
 *  - played   – DJ ju už zahral, presunutá do sekcie „Už hrané"
 *  - rejected – DJ ju označil, že ju nezahrá (napr. nevhodná / nedá sa)
 */
export const songStatusEnum = pgEnum("song_status", [
  "queued",
  "played",
  "rejected",
]);

/**
 * Verejný wedding playlist. Ktokoľvek s odkazom môže pridať pesničku,
 * ostatní môžu hlasovať (jeden hlas na `voterId` = anonymné UUID
 * uložené v localStorage prehliadača).
 */
export const songs = pgTable("songs", {
  id: serial("id").primaryKey(),
  weddingId: weddingId(),
  title: varchar("title", { length: 255 }).notNull(),
  artist: varchar("artist", { length: 255 }).notNull().default(""),
  /** Kto pesničku pridal — voľné meno / prezývka, len na zobrazenie. */
  addedBy: varchar("added_by", { length: 100 }).notNull().default(""),
  /** Voliteľná poznámka (napr. odkaz pre DJ-a, prečo je to dôležité…). */
  note: text("note").notNull().default(""),
  status: songStatusEnum("status").notNull().default("queued"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  /** Kedy DJ naposledy zmenil status (played / rejected / späť do queue). */
  statusChangedAt: timestamp("status_changed_at", { withTimezone: true }),
});

/**
 * Jeden hlas = jeden riadok. Unikátny index (song_id, voter_id) zabezpečí,
 * že jeden anonymný „voter" (browser) nemôže hlasovať za tú istú pesničku
 * dvakrát. Toggle = INSERT / DELETE.
 */
export const songVotes = pgTable(
  "song_votes",
  {
    id: serial("id").primaryKey(),
    weddingId: weddingId(),
    songId: integer("song_id")
      .notNull()
      .references(() => songs.id, { onDelete: "cascade" }),
    /** Anonymné UUID z localStorage klienta (žiadne PII). */
    voterId: varchar("voter_id", { length: 64 }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [uniqueIndex("song_votes_song_voter_uniq").on(t.songId, t.voterId)],
);

export type SongStatus = (typeof songStatusEnum.enumValues)[number];
export type Song = typeof songs.$inferSelect;
export type NewSong = typeof songs.$inferInsert;
export type SongVote = typeof songVotes.$inferSelect;
export type NewSongVote = typeof songVotes.$inferInsert;

/**
 * Tvar stola — ovplyvňuje spôsob zadávania kapacity:
 *  - `circle`    – ľudia sedia dookola, kapacita = celkový počet miest
 *  - `rectangle` – ľudia sedia na stranách, kapacita = 2*long + 2*short
 */
export const seatingTableShapeEnum = pgEnum("seating_table_shape", [
  "circle",
  "rectangle",
]);

/**
 * Stoly na svadobnej hostine — jeden riadok = jeden fyzický stôl v sále.
 * Používame ich v admin /seating stránke (drag & drop zasadací poriadok).
 *
 * `capacity` = odporúčaný max. počet stoličiek (soft-limit, iba varovanie
 * v UI — nikdy neblokujeme priradenie, admin vie najlepšie). Pre
 * obdĺžnikové stoly je odvodená z `seatsLong + seatsShort`, pre kruhové
 * sa zadáva priamo.
 *
 * `shape` – vizuálny tvar stola. Ovplyvňuje render karty a formulár.
 * `seatsLong` / `seatsShort` – iba pre obdĺžnik (počet miest na dlhej /
 * krátkej strane, zrkadlí sa aj na druhú stranu). Pre kruh = NULL.
 * `orderIndex` = poradie zobrazenia v mriežke (drag & drop reordering).
 */
export const seatingTables = pgTable("seating_tables", {
  id: serial("id").primaryKey(),
  weddingId: weddingId(),
  name: varchar("name", { length: 100 }).notNull(),
  capacity: integer("capacity").notNull().default(8),
  shape: seatingTableShapeEnum("shape").notNull().default("circle"),
  seatsLong: integer("seats_long"),
  seatsShort: integer("seats_short"),
  orderIndex: integer("order_index").notNull().default(0),
  /**
   * Pozícia stola na mape miestnosti (/seating/mapa) v cm — stred stola.
   * NULL = stôl ešte nebol umiestnený (mapa ho dočasne poukladá sama).
   * `mapRotation` v stupňoch, po smere hodinových ručičiek.
   */
  mapX: real("map_x"),
  mapY: real("map_y"),
  mapRotation: real("map_rotation").notNull().default(0),
  /**
   * Presné rozmery stola na mape v cm (šírka × hĺbka pri nulovom otočení;
   * pri okrúhlom stole je `mapWidth` priemer a `mapHeight` sa ignoruje).
   * NULL = odvodí sa z počtu miest (`getTableFootprintCm`).
   */
  mapWidth: real("map_width"),
  mapHeight: real("map_height"),
});

export type SeatingTableShape =
  (typeof seatingTableShapeEnum.enumValues)[number];
export type SeatingTable = typeof seatingTables.$inferSelect;
export type NewSeatingTable = typeof seatingTables.$inferInsert;

/**
 * Ženích a nevesta v zasadacom poriadku. Zámerne NIE sú v `guests` —
 * nemajú pozvánku, RSVP ani sa nerátajú do počtov hostí. Slúžia iba na
 * to, aby sa dali v /seating posadiť k stolu ako ktokoľvek iný.
 *
 * Jeden riadok na rolu v rámci svadby (PK = svadba + rola); oba riadky
 * vkladá migrácia.
 * `seatingTableId` / `seatingOrderIndex` majú rovnaký význam ako
 * pri hosťoch (NULL = pool „Nezasadení").
 */
export const coupleRoleEnum = pgEnum("couple_role", ["bride", "groom"]);

export const seatingCouple = pgTable(
  "seating_couple",
  {
    role: coupleRoleEnum("role").notNull(),
    weddingId: weddingId(),
    name: varchar("name", { length: 100 }).notNull(),
    seatingTableId: integer("seating_table_id").references(
      () => seatingTables.id,
      { onDelete: "set null" },
    ),
    seatingOrderIndex: integer("seating_order_index").notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.weddingId, t.role] })],
);

export type CoupleRole = (typeof coupleRoleEnum.enumValues)[number];
export type SeatingCoupleMember = typeof seatingCouple.$inferSelect;

/**
 * Pôdorys sály pre /seating/mapa — mnohouholník v cm (body po obvode).
 * Jeden riadok na svadbu, pre pôvodnú svadbu ho vložila migrácia
 * s defaultným obdĺžnikom.
 */
export const seatingRoom = pgTable("seating_room", {
  weddingId: weddingId().primaryKey(),
  points: jsonb("points").$type<[number, number][]>().notNull(),
});

export type SeatingRoom = typeof seatingRoom.$inferSelect;

/**
 * Dizajn stránky nastavený adminom v /design — 5 farieb palety (roly ako
 * `--palette-1..5` v globals.css) a písmo. Jeden riadok na svadbu; kým
 * neexistuje, platí predvolený dizajn z globals.css.
 */
export const siteTheme = pgTable("site_theme", {
  weddingId: weddingId().primaryKey(),
  palette: jsonb("palette").$type<string[]>().notNull(),
  font: varchar("font", { length: 32 }).notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export type SiteTheme = typeof siteTheme.$inferSelect;

/** Farebné témy, ktoré si admin uložil v /design (aby sa k nim vedel vrátiť). */
export const savedThemes = pgTable("saved_themes", {
  id: serial("id").primaryKey(),
  weddingId: weddingId(),
  name: varchar("name", { length: 60 }).notNull(),
  palette: jsonb("palette").$type<string[]>().notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type SavedTheme = typeof savedThemes.$inferSelect;

/**
 * Vlastné písma z Google Fonts pridané v /design. `cssUrl` je overená
 * adresa stylesheetu (fonts.googleapis.com/css2?...). V `site_theme.font`
 * sa na ne odkazuje ako `custom:<id>`.
 */
export const customFonts = pgTable(
  "custom_fonts",
  {
    id: serial("id").primaryKey(),
    weddingId: weddingId(),
    family: varchar("family", { length: 80 }).notNull(),
    cssUrl: text("css_url").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("custom_fonts_wedding_family_uniq").on(t.weddingId, t.family)],
);

export type CustomFont = typeof customFonts.$inferSelect;

/**
 * Obsah hlavnej stránky z editora (/editor) — celý zoznam blokov ako JSON
 * (štruktúra a validácia v app/lib/page-blocks.ts). Jeden riadok
 * na svadbu; kým neexistuje, zobrazí sa pôvodný obsah stránky.
 */
export const mainPage = pgTable("main_page", {
  weddingId: weddingId().primaryKey(),
  content: jsonb("content").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

/**
 * Nastavenie formulára na potvrdenie účasti z /editor/potvrdenie (JSON,
 * štruktúra a validácia v app/lib/rsvp-form.ts). Jeden riadok na svadbu;
 * kým neexistuje, platí pôvodný formulár.
 */
export const rsvpForm = pgTable("rsvp_form", {
  weddingId: weddingId().primaryKey(),
  content: jsonb("content").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

/**
 * Používateľské účty (organizátori svadieb). E-mail ukladáme malými
 * písmenami, heslo ako scrypt hash (app/lib/password.ts).
 */
export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  email: varchar("email", { length: 255 }).notNull().unique(),
  name: varchar("name", { length: 255 }).notNull().default(""),
  passwordHash: text("password_hash").notNull(),
  /**
   * Kedy používateľ pri registrácii súhlasil s obchodnými podmienkami
   * a vzal na vedomie zásady ochrany osobných údajov. NULL = účet spred
   * zavedenia súhlasu (alebo založený skriptom `npm run user:add`).
   */
  termsAcceptedAt: timestamp("terms_accepted_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type User = typeof users.$inferSelect;

/**
 * Rola používateľa v jednej svadbe:
 *  - owner – zakladateľ (neskôr platby, mazanie svadby)
 *  - admin – plný prístup k administrácii svadby
 *  - dj    – iba ovládanie playlistu (DJ bez účtu sa hlási DJ heslom)
 */
export const memberRoleEnum = pgEnum("member_role", ["owner", "admin", "dj"]);

export const weddingMembers = pgTable(
  "wedding_members",
  {
    weddingId: weddingId(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    role: memberRoleEnum("role").notNull(),
    /** Posielať e-mail, keď hosť potvrdí účasť (prepínač v /nastavenia). */
    notifyRsvp: boolean("notify_rsvp").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.weddingId, t.userId] })],
);

export type MemberRole = (typeof memberRoleEnum.enumValues)[number];

/**
 * Prihlásenia. Cookie nesie náhodný token, v DB je iba jeho SHA-256
 * (únik DB neumožní prihlásenie). Session platí iba pre jednu svadbu —
 * cookie je aj tak viazaná na host. `userId` NULL = DJ prihlásený DJ heslom.
 * `weddingId` NULL = prihlásenie do účtu na hlavnej doméne (/moje-svadby).
 */
export const sessions = pgTable(
  "sessions",
  {
    id: varchar("id", { length: 64 }).primaryKey(),
    weddingId: integer("wedding_id").references(() => weddings.id, { onDelete: "cascade" }),
    userId: integer("user_id").references(() => users.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  },
  (t) => [index("sessions_user_idx").on(t.userId)],
);

/**
 * Jednorazové tokeny na prechod z hlavnej domény do administrácie svadby
 * (subdoména má vlastné cookies, viď app/prechod/route.ts). Platia minútu,
 * v DB je iba SHA-256 tokenu, použitím sa zmažú.
 */
export const loginTokens = pgTable("login_tokens", {
  id: varchar("id", { length: 64 }).primaryKey(),
  weddingId: weddingId(),
  userId: integer("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
});

/**
 * Odkazy na obnovenie zabudnutého hesla (/zabudnute-heslo → e-mail →
 * /nove-heslo?t=…). Platia hodinu, v DB je iba SHA-256 tokenu, použitím
 * (aj ostatné tokeny používateľa) sa zmažú.
 */
export const passwordResets = pgTable(
  "password_resets",
  {
    id: varchar("id", { length: 64 }).primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  },
  (t) => [index("password_resets_user_idx").on(t.userId)],
);

/**
 * Počítadlo neúspešných prihlásení (ochrana proti hádaniu hesla).
 * Kľúč napr. `login:<email>` alebo `dj:<weddingId>`.
 */
export const loginAttempts = pgTable("login_attempts", {
  key: varchar("key", { length: 255 }).primaryKey(),
  count: integer("count").notNull().default(0),
  resetAt: timestamp("reset_at", { withTimezone: true }).notNull(),
});

/**
 * Albumy oficiálnych fotiek (kategórie, napr. „Obrad", „Párty") — iba
 * admin, fotky od hostí sú bez albumu.
 */
export const photoAlbums = pgTable(
  "photo_albums",
  {
    id: serial("id").primaryKey(),
    weddingId: weddingId(),
    name: varchar("name", { length: 80 }).notNull(),
    orderIndex: integer("order_index").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("photo_albums_wedding_idx").on(t.weddingId)],
);

export type PhotoAlbum = typeof photoAlbums.$inferSelect;

/** `official` = nahral admin do albumu, `guest` = nahral hosť. */
export const photoKindEnum = pgEnum("photo_kind", ["official", "guest"]);
export type PhotoKind = (typeof photoKindEnum.enumValues)[number];

/**
 * Fotky — súbory sú vo Vercel Blob (verejné URL s náhodnou príponou),
 * tu sú iba odkazy a údaje o nich. Cesta v Blobe začína `w<weddingId>/`.
 */
export const photos = pgTable(
  "photos",
  {
    id: serial("id").primaryKey(),
    weddingId: weddingId(),
    kind: photoKindEnum("kind").notNull(),
    /** Iba oficiálne fotky; zmazaním albumu sa zmažú aj jeho fotky. */
    albumId: integer("album_id").references(() => photoAlbums.id, { onDelete: "cascade" }),
    /** Zmenšená verzia na zobrazenie (max ~2500 px). */
    url: text("url").notNull(),
    /** Malý náhľad do mriežky galérie. */
    thumbUrl: text("thumb_url").notNull(),
    /** Originál na stiahnutie (iba oficiálne fotky, inak NULL). */
    originalUrl: text("original_url"),
    width: integer("width"),
    height: integer("height"),
    /** Kto fotku nahral — meno hosťa / pozvánky (pri admine NULL). */
    uploaderName: varchar("uploader_name", { length: 120 }),
    /** Pozvánka hosťa, ak nahrával s kódom (zmazaním pozvánky ostane fotka). */
    invitationId: integer("invitation_id").references(() => invitations.id, { onDelete: "set null" }),
    /** Admin fotku skryl z verejnej galérie. */
    hidden: boolean("hidden").notNull().default(false),
    orderIndex: integer("order_index").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("photos_wedding_kind_idx").on(t.weddingId, t.kind),
    index("photos_album_idx").on(t.albumId),
  ],
);

export type Photo = typeof photos.$inferSelect;

/**
 * Bezplatné svadobné odpočty / save the date na hlavnej doméne
 * (`/odpocet/<slug>`) — bez účtu. Kto pozná tajný kľúč (v DB iba jeho
 * SHA-256), môže odpočet upravovať. Obsah a dizajn sú v `data`
 * (typ `CountdownData`, app/odpocet/lib/designs.ts), validuje ich server.
 */
export const countdowns = pgTable(
  "countdowns",
  {
    id: serial("id").primaryKey(),
    slug: varchar("slug", { length: 63 }).notNull().unique(),
    editTokenHash: varchar("edit_token_hash", { length: 64 }).notNull(),
    /** Okamih svadby (UTC) — z dátumu, času a časového pásma v `data`. */
    eventAt: timestamp("event_at", { withTimezone: true }).notNull(),
    data: jsonb("data").notNull(),
    /** Fotka vo Vercel Blob (na zmazanie pri výmene). */
    imageUrl: text("image_url"),
    views: integer("views").notNull().default(0),
    /** Interný / testovací (vytvoril platformový admin) — nepočíta sa do metrík v /admin. */
    internal: boolean("internal").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("countdowns_event_at_idx").on(t.eventAt)],
);

export type Countdown = typeof countdowns.$inferSelect;

/**
 * Nastavenia šablón odpočtov z platformového adminu (/odpocet/admin):
 * viditeľnosť, poradie a odznak. Šablóny samotné sú v kóde
 * (`TEMPLATES`, app/odpocet/lib/designs.ts) — šablóna bez riadku tu
 * je viditeľná, na konci zoznamu a s odznakom z kódu.
 */
export const countdownTemplateSettings = pgTable("countdown_template_settings", {
  templateId: varchar("template_id", { length: 64 }).primaryKey(),
  position: integer("position").notNull(),
  hidden: boolean("hidden").notNull().default(false),
  /** Odznak v galérii; "" = žiadny. */
  badge: varchar("badge", { length: 16 }).notNull().default(""),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

/**
 * Vlastné šablóny odpočtov vytvorené v /odpocet/admin (napr. z obrázka
 * cez AI). `style` je typ `Style` (app/odpocet/lib/designs.ts), pri čítaní
 * sa vždy prečistí cez `sanitizeStyle`. Viditeľnosť, poradie a odznak sú
 * ako pri ostatných šablónach v `countdown_template_settings`.
 */
export const countdownCustomTemplates = pgTable("countdown_custom_templates", {
  id: varchar("id", { length: 64 }).primaryKey(),
  name: varchar("name", { length: 80 }).notNull(),
  kind: varchar("kind", { length: 16 }).notNull().default("countdown"),
  style: jsonb("style").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export type CountdownCustomTemplate = typeof countdownCustomTemplates.$inferSelect;

/** Podúloha v checkliste (uložená v `checklist_tasks.subtasks`). */
export type ChecklistSubtask = { id: string; text: string; done: boolean };

/** Kategória checklistu / rozpočtu — rovnaký tvar ako `CategoryDef` v app/lib/checklist.ts. */
export type ChecklistCategoryDef = { key: string; label: string; emoji: string; color: string };

/** Fáza checklistu — rovnaký tvar ako `Phase` v app/lib/checklist.ts. */
export type ChecklistPhase = { key: string; label: string; daysBefore: number; emoji: string };

/**
 * Bezplatný plánovač (/planovac na hlavnej doméne) — checklist a rozpočet
 * bez svadobnej stránky a bez účtu, ako Save the Date. Kto pozná tajný
 * kľúč (cookie / súkromný odkaz; v DB iba jeho SHA-256), plánovač používa.
 * Úlohy a položky rozpočtu majú namiesto `wedding_id` vyplnené `planner_id`.
 * Pri založení svadobnej stránky sa presunú do svadby (`movedToWeddingId`).
 */
export const planners = pgTable("planners", {
  id: serial("id").primaryKey(),
  tokenHash: varchar("token_hash", { length: 64 }).notNull().unique(),
  /** Dátum svadby (YYYY-MM-DD), ako `weddings.wedding_date`. */
  weddingDate: date("wedding_date", { mode: "string" }),
  /** Celkový rozpočet v centoch, ako `weddings.budget_total`. */
  budgetTotal: integer("budget_total"),
  /** Vlastné kategórie, ako `weddings.categories`. */
  categories: jsonb("categories").$type<ChecklistCategoryDef[]>(),
  /** Svadba, do ktorej sa plánovač presunul (potom je prázdny). */
  movedToWeddingId: integer("moved_to_wedding_id").references((): AnyPgColumn => weddings.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  lastSeenAt: timestamp("last_seen_at", { withTimezone: true }).notNull().defaultNow(),
});

export type Planner = typeof planners.$inferSelect;

/**
 * Svadobný checklist (/checklist) — úlohy páru. Fáza (`phase`, kľúč z
 * app/lib/checklist.ts) určuje odporúčaný termín relatívne k dátumu
 * svadby, `due_date` ho môže prepísať pevným dátumom.
 */
export const checklistTasks = pgTable(
  "checklist_tasks",
  {
    id: serial("id").primaryKey(),
    weddingId: integer("wedding_id").references((): AnyPgColumn => weddings.id, { onDelete: "cascade" }),
    /** Úloha z bezplatného plánovača (bez svadby) — presne jedno z wedding_id / planner_id. */
    plannerId: integer("planner_id").references((): AnyPgColumn => planners.id, { onDelete: "cascade" }),
    title: varchar("title", { length: 200 }).notNull(),
    notes: text("notes").notNull().default(""),
    category: varchar("category", { length: 20 }).notNull().default("other"),
    /** Zastarané — checklist už fázy nepoužíva (termín je v `due_date`). */
    phase: varchar("phase", { length: 10 }).notNull().default("3m"),
    dueDate: date("due_date", { mode: "string" }),
    /** Kto úlohu rieši — kľúč z ASSIGNEES (app/lib/checklist.ts), "" = nikto. */
    assignee: varchar("assignee", { length: 10 }).notNull().default(""),
    /** Zastarané — nahradila ho `priority` (hviezdička = „high“). */
    starred: boolean("starred").notNull().default(false),
    /** Urgencia — kľúč z PRIORITIES (app/lib/checklist.ts), "" = bez urgencie. */
    priority: varchar("priority", { length: 10 }).notNull().default(""),
    /** Odkaz (web dodávateľa, dokument…), "" = žiadny. */
    link: text("link").notNull().default(""),
    done: boolean("done").notNull().default(false),
    /** Rozpracovaná (stav „v procese“); pri `done` sa ignoruje. */
    inProgress: boolean("in_progress").notNull().default(false),
    doneAt: timestamp("done_at", { withTimezone: true }),
    subtasks: jsonb("subtasks").$type<ChecklistSubtask[]>().notNull().default([]),
    orderIndex: integer("order_index").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("checklist_tasks_wedding_idx").on(t.weddingId),
    index("checklist_tasks_planner_idx").on(t.plannerId),
    check("checklist_tasks_owner_check", sql`num_nonnulls(${t.weddingId}, ${t.plannerId}) = 1`),
  ],
);

export type ChecklistTask = typeof checklistTasks.$inferSelect;

/** Platba k položke rozpočtu (uložená v `budget_items.payments`), suma v centoch. */
export type BudgetPayment = {
  id: string;
  amount: number;
  /** `deposit` = záloha, `final` = doplatok, `payment` = iná splátka. */
  kind: "deposit" | "payment" | "final";
  /** YYYY-MM-DD */
  date: string;
};

/**
 * Rozpočet svadby (/rozpocet) — položky výdavkov. Sumy sú v centoch (EUR).
 * Položka môže byť naviazaná na úlohu z checklistu (`task_id`), vtedy ju
 * checklist zobrazí pri úlohe a rozpočet ukáže stav úlohy.
 */
export const budgetItems = pgTable(
  "budget_items",
  {
    id: serial("id").primaryKey(),
    weddingId: integer("wedding_id").references((): AnyPgColumn => weddings.id, { onDelete: "cascade" }),
    /** Položka z bezplatného plánovača (bez svadby) — presne jedno z wedding_id / planner_id. */
    plannerId: integer("planner_id").references((): AnyPgColumn => planners.id, { onDelete: "cascade" }),
    title: varchar("title", { length: 200 }).notNull(),
    /** Kľúč z CATEGORIES (app/lib/checklist.ts) — rovnaké kategórie ako úlohy. */
    category: varchar("category", { length: 20 }).notNull().default("other"),
    /** Plánovaná suma. */
    planned: integer("planned").notNull().default(0),
    /** Skutočná cena (z ponuky / faktúry). NULL = zatiaľ iba odhad. */
    actual: integer("actual"),
    /** Súčet `payments` — prepočíta ho server pri každej zmene platieb. */
    paid: integer("paid").notNull().default(0),
    /** Platby (záloha, splátky, doplatok). */
    payments: jsonb("payments").$type<BudgetPayment[]>().notNull().default([]),
    /** Dohodnutá záloha. NULL = bez zálohy. */
    deposit: integer("deposit"),
    vendor: varchar("vendor", { length: 120 }).notNull().default(""),
    notes: text("notes").notNull().default(""),
    /** Splatnosť doplatku. */
    dueDate: date("due_date", { mode: "string" }),
    taskId: integer("task_id").references(() => checklistTasks.id, { onDelete: "set null" }),
    orderIndex: integer("order_index").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("budget_items_wedding_idx").on(t.weddingId),
    index("budget_items_planner_idx").on(t.plannerId),
    index("budget_items_task_idx").on(t.taskId),
    check("budget_items_owner_check", sql`num_nonnulls(${t.weddingId}, ${t.plannerId}) = 1`),
  ],
);

export type BudgetItem = typeof budgetItems.$inferSelect;
