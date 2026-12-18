import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

test("static practice page is present with noindex meta and unlinked", () => {
  const root = process.cwd();
  const pagePath = join(root, "public", "practice", "index.html");
  assert.equal(existsSync(pagePath), true);

  const html = readFileSync(pagePath, "utf8");
  assert.match(html, /<title>ATA-101 Final Exam/);
  assert.match(html, /<meta\s+name="robots"\s+content="noindex,\s*nofollow"\s*\/?>/i);
  assert.match(html, /id="site-island"/);
  assert.match(html, /id="site-island-drawer"/);
  assert.match(html, /id="profile-photo-viewer"/);
  assert.match(html, /html\[data-theme="dark"\]/);

  for (const sitemap of ["sitemap.xml", join("public", "sitemap.xml")]) {
    const xml = readFileSync(join(root, sitemap), "utf8");
    assert.doesNotMatch(xml, /\/practice|ata101/i);
  }

  for (const file of readdirSync(join(root, "src"))) {
    if (!/\.(tsx?|jsx?|html|json)$/.test(file)) continue;
    const content = readFileSync(join(root, "src", file), "utf8");
    assert.doesNotMatch(content, /["'`]\/practice\/?["'`]/);
  }

  for (const removed of [
    join("api", "practice.js"),
    join("private", "ata101.html"),
    "vercel.json",
  ]) {
    assert.equal(existsSync(join(root, removed)), false);
  }
});
