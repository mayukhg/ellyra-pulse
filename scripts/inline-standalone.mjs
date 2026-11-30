// Inlines the JS and CSS emitted by `vite build -c vite.standalone.config.ts` into the HTML,
// producing one self-contained file that opens straight from disk.
import { readFileSync, writeFileSync, rmSync } from "node:fs";
import { join } from "node:path";

const dir = "dist-standalone";
let html = readFileSync(join(dir, "index.html"), "utf8");
const used = [];

html = html.replace(
  /<link rel="stylesheet"[^>]*href="\.\/(assets\/[^"]+\.css)"[^>]*>/g,
  (_, file) => {
    used.push(file);
    return `<style>\n${readFileSync(join(dir, file), "utf8")}\n</style>`;
  },
);
html = html.replace(
  /<script type="module"[^>]*src="\.\/(assets\/[^"]+\.js)"[^>]*><\/script>/g,
  (_, file) => {
    used.push(file);
    const js = readFileSync(join(dir, file), "utf8").replace(/<\/script/gi, "<\\/script");
    return `<script type="module">\n${js}\n</script>`;
  },
);

if (used.length === 0) throw new Error("No assets inlined — check the build output.");
const out = join("standalone", "ellyra-pulse-standalone.html");
writeFileSync(out, html);
rmSync(join(dir, "assets"), { recursive: true, force: true });
rmSync(dir, { recursive: true, force: true });
console.log(`Wrote ${out} (${(html.length / 1024).toFixed(0)} KB), inlined: ${used.join(", ")}`);
