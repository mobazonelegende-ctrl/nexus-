import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { pool } from "./db.js";

const migrationFiles = [
  "001_initial_schema.sql",
  "002_post_details.sql",
  "003_competitions.sql",
  "004_social_profile.sql",
  "005_profile_highlights.sql",
  "006_direct_messages.sql",
  "007_account_auth.sql",
];

async function applyMigrations() {
  try {
    for (const file of migrationFiles) {
      const migrationUrl = new URL(`../neon/migrations/${file}`, import.meta.url);
      const migration = await readFile(fileURLToPath(migrationUrl), "utf8");
      await pool.query(migration);
      console.log(`Applied ${file}.`);
    }
  } finally {
    await pool.end();
  }
}

applyMigrations().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
