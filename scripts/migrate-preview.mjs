import { spawnSync } from "node:child_process";

const environment = process.env.VERCEL_ENV;
if (environment !== "preview" && environment !== "production") process.exit(0);
if (!process.env.DATABASE_URL) {
  console.error(`${environment} migration skipped: DATABASE_URL is not configured.`);
  process.exit(1);
}

const env = {
  ...process.env,
  DATABASE_URL_UNPOOLED: process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL
};
const result = spawnSync("npx", ["prisma", "migrate", "deploy"], { env, stdio: "inherit" });
if (result.error) {
  console.error(`${environment} migration command could not start.`);
  process.exit(1);
}
process.exit(result.status ?? 1);
