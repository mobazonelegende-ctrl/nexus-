import { createApp } from "./app.js";
import { pool } from "./db.js";

const port = Number(process.env.PORT ?? 4000);
const app = createApp();
const server = app.listen(port, "0.0.0.0", () => {
  console.log(`NEXUS API listening on port ${port}`);
});

async function shutdown() {
  server.close(async () => {
    await pool.end();
    process.exit(0);
  });
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
