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
    assert.doesNotMatch(html, /serazul-backend\.vercel\.app/);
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
    if (String(url).includes("/rest/v1/media?")) {
      return {
        ok: true,
        status: 200,
        json: async () => ([{ storage_path: "b222b075-e1ef-4a56-b0b9-7ec4e1cc7294/2d349fa8-aa25-4877-9b36-1d5d459d0136.webp", alt: "my portrait" }])
      };
    }
    assert.match(String(url), /\/storage\/v1\/object\/sign\/site-media\//);
    assert.equal(options.method, "POST");
    return {
      ok: true,
      status: 200,
      json: async () => ({ signedURL: "/object/sign/site-media/b222b075-e1ef-4a56-b0b9-7ec4e1cc7294/2d349fa8-aa25-4877-9b36-1d5d459d0136.webp?token=abc" })
    };
  };
  globalThis.document = {
    querySelector: selector => selector === "link[data-profile-favicon]" ? link : null
  };
  try {
    assert.equal(await getProfilePhoto(), "https://krtnmzfucyfgalxvnuwj.supabase.co/storage/v1/object/sign/site-media/b222b075-e1ef-4a56-b0b9-7ec4e1cc7294/2d349fa8-aa25-4877-9b36-1d5d459d0136.webp?token=abc");
    await updateTabIcon();
    assert.equal(iconHref, "https://krtnmzfucyfgalxvnuwj.supabase.co/storage/v1/object/sign/site-media/b222b075-e1ef-4a56-b0b9-7ec4e1cc7294/2d349fa8-aa25-4877-9b36-1d5d459d0136.webp?token=abc");
    assert.equal(requested, 2);
  } finally {
    globalThis.fetch = originalFetch;
    if (originalDocument === undefined) delete globalThis.document;
    else globalThis.document = originalDocument;
  }
});
