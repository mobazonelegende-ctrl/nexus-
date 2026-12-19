import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { pool } from "./db.js";

const migrationUrl = new URL("../neon/migrations/001_initial_schema.sql", import.meta.url);
const migration = await readFile(fileURLToPath(migrationUrl), "utf8");

try {
  await pool.query(migration);
  console.log("NEXUS Neon schema applied.");
} finally {
  await pool.end();
}
