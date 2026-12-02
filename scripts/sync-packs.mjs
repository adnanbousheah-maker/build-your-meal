// Copies every asset pack from assets/packs/<id>/ to public/packs/<id>/ and
// writes public/packs/index.json (the list of installed packs). A new image
// bank = a new folder under assets/packs with the same manifest contract.
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const root = process.cwd();
const src = join(root, "assets", "packs");
const dst = join(root, "public", "packs");

if (!existsSync(src)) {
  console.error("[packs] assets/packs not found");
  process.exit(1);
}

rmSync(dst, { recursive: true, force: true });
mkdirSync(dst, { recursive: true });

const index = [];
for (const id of readdirSync(src, { withFileTypes: true })) {
  if (!id.isDirectory()) continue;
  const manifestPath = join(src, id.name, "manifest.json");
  if (!existsSync(manifestPath)) {
    console.warn(`[packs] skipping ${id.name}: no manifest.json`);
    continue;
  }
  const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
  cpSync(join(src, id.name), join(dst, id.name), { recursive: true });
  index.push({
    id: manifest.pack_id ?? id.name,
    name: manifest.name ?? { ar: id.name, en: id.name },
    version: manifest.version ?? 1,
  });
}

writeFileSync(join(dst, "index.json"), JSON.stringify({ packs: index }, null, 2));

// The seed's pack manifest is also bundled, so the first screen can draw the
// burger straight from the HTML (no manifest round trip before the first paint).
const seed = JSON.parse(readFileSync(join(root, "data", "seed", "demo-restaurant.json"), "utf8"));
const seedPack = seed.restaurant?.asset_pack;
const genDir = join(root, "src", "generated");
mkdirSync(genDir, { recursive: true });
const seedManifest = join(src, seedPack ?? "", "manifest.json");
writeFileSync(
  join(genDir, "default-pack.json"),
  existsSync(seedManifest) ? readFileSync(seedManifest, "utf8") : "null",
);
console.log(`[packs] synced ${index.length} pack(s): ${index.map((p) => p.id).join(", ")}`);
