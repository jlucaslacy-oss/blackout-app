// Fails the EAS build when the Supabase config is missing, instead of
// shipping a binary that crashes on launch ("supabaseUrl is required").
const fs = require("fs");
const path = require("path");

const REQUIRED = ["EXPO_PUBLIC_SUPABASE_URL", "EXPO_PUBLIC_SUPABASE_ANON_KEY"];
const fromFile = {};
const envPath = path.join(__dirname, "..", ".env");
if (fs.existsSync(envPath)) {
  for (const line of fs.readFileSync(envPath, "utf8").split("\n")) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.+?)\s*$/);
    if (m) fromFile[m[1]] = m[2];
  }
}
const missing = REQUIRED.filter((k) => {
  const v = process.env[k] || fromFile[k];
  return !v || v.startsWith("<");
});
if (missing.length) {
  console.error(
    `\n✖ Missing ${missing.join(", ")}.\n` +
      "  The app cannot start without them. Make sure .env is uploaded\n" +
      "  (see .easignore) or set them as EAS environment variables.\n"
  );
  process.exit(1);
}
console.log("✔ Supabase env vars present");
