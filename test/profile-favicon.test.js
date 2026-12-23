import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { getProfilePhoto, updateTabIcon } from "../src/profile-photo.ts";

test("site pages use the selected photo for the tab rather than the green S favicon", async () => {
  for (const page of ["index.html", "about.html", "gallery.html"]) {
    const html = await readFile(new URL("../" + page, import.meta.url), "utf8");
    assert.match(html, /data-profile-favicon/);
    assert.match(html, /href="\/profile-icon\.png"/);
    assert.match(html, /property="og:image" content="https:\/\/serazulh.com\/profile-photo\.jpg"/);
    assert.match(html, /rel="apple-touch-icon" href="\/apple-touch-icon\.png"/);
    assert.doesNotMatch(html, /serazul-backend\.vercel\.app|supabase\.co|sb_publishable_/);
    assert.match(html, /https:\/\/manage\.serazulh\.com/);
    assert.doesNotMatch(html, /href="data:image|object\/sign/);
  }
  // Static HTML exposes the crawlable current photo before JavaScript runs.
});

test("tab icon and header share one fresh profile lookup", async () => {
  const originalFetch = globalThis.fetch;
  const originalDocument = globalThis.document;
  let requested = 0;
  let iconHref = "data:,";
  const link = { set href(value) { iconHref = value; } };
  globalThis.fetch = async (url, options) => {
    requested++;
    assert.match(String(url), /https:\/\/manage\.serazulh\.com\/api\/public\/profile/);
    return {
      ok: true,
      status: 200,
      json: async () => ({ url: "https://manage.serazulh.com/api/public/profile-image.png", alt: "my portrait" })
    };
  };
  globalThis.document = {
    querySelector: selector => selector === "link[data-profile-favicon]" ? link : null
  };
  try {
    assert.equal(await getProfilePhoto(), "https://manage.serazulh.com/api/public/profile-image.png");
    await updateTabIcon();
    assert.equal(iconHref, "https://manage.serazulh.com/api/public/profile-image.png");
    assert.equal(requested, 1);
  } finally {
    globalThis.fetch = originalFetch;
    if (originalDocument === undefined) delete globalThis.document;
    else globalThis.document = originalDocument;
  }
});
