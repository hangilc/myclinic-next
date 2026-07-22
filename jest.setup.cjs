// Loads .env.development so tests can read env vars (e.g. ONSHI_EXAMPLE, which
// points at the onshi-result fixture directory). Jest does not read .env files
// on its own — that is a Next.js loader — so we do it here via setupFiles.
const path = require("path");
require("dotenv").config({ path: path.resolve(__dirname, ".env.development") });
