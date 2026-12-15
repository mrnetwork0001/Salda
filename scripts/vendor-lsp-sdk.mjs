// Copy fiber-lsp-sdk's browser build (ES modules + its WASM signer) to
// public/vendor, where the sender's own wallet loads it as plain modules.
// The SDK loads its WASM with top-level await, which the app bundler need not handle.
import { cpSync, existsSync, mkdirSync, rmSync } from "fs";
import { dirname, join } from "path";
import { fileURLToPath } from "url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const from = join(root, "node_modules", "fiber-lsp-sdk", "dist");
const to = join(root, "public", "vendor", "fiber-lsp-sdk");
if (!existsSync(from)) {
  console.warn("fiber-lsp-sdk is not installed; the own-wallet feature will be unavailable");
  process.exit(0);
}
rmSync(to, { recursive: true, force: true });
mkdirSync(to, { recursive: true });
cpSync(from, to, { recursive: true, filter: (p) => !p.endsWith(".map") && !p.endsWith(".d.ts") });
console.log("fiber-lsp-sdk copied to public/vendor/fiber-lsp-sdk");
