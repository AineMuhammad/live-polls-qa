/**
 * Creates .env from .env.example with a freshly generated AUTH_SECRET.
 *
 *   npm run env:init
 */
import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";

if (existsSync(".env")) {
  console.log(".env already exists; leaving it untouched.");
  process.exit(0);
}

const secret = randomBytes(32).toString("base64");
const content = readFileSync(".env.example", "utf8").replace(/^AUTH_SECRET=.*$/m, `AUTH_SECRET=${secret}`);
writeFileSync(".env", content);
console.log("Created .env with a new AUTH_SECRET.");
