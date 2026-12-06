import { test, expect } from "@playwright/test";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

// Run against the built GitHub Pages site, served using Vite preview.
test.use({ baseURL: "http://127.0.0.1:4173" });

for (const [mode, width, height] of [
  ["desktop", 1440, 900],
  ["compact desktop", 1100, 800]
]) {
  test(mode + ": navigate through all clean portfolio URLs", async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    await expect(page.locator(".menu-orb")).toHaveCount(0);
    await expect(page.locator("#portfolio-menu")).toHaveCount(0);
    await expect(page.locator(".theme-toggle")).toHaveCount(0);

    const nav = page.locator(".desktop-nav");
    const island = page.locator(".site-island");
    await expect(nav).toBeVisible();
    await expect(island).toBeVisible();

    const islandBox = await island.boundingBox();
    const navBox = await nav.boundingBox();
    expect(islandBox).not.toBeNull();
    expect(navBox).not.toBeNull();
    expect(islandBox.x + islandBox.width).toBeLessThan(navBox.x);

    for (const destination of ["/aboutme", "/blog", "/gallery", "/get-in-touch"]) {
      await nav.locator('a[href="' + destination + '"]').click();
      await expect(page).toHaveURL(new RegExp(destination + "/?$"));
      await expect(page.locator("#main")).toBeVisible();
      await nav.locator('a[href="/"]').click();
      await expect(page).toHaveURL(/\/$/);
    }
    await nav.locator('a[href="/"]').click();
    await expect(page).toHaveURL(/\/$/);
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeLessThan(10);

    // Dynamic Island works on desktop too, including theme switching and Ask Me.
    const toggle = island.locator(".island-toggle");
    await toggle.click();
    await expect(island).toHaveClass(/is-expanded/);
    const drawer = page.locator("#site-island-drawer");
    await expect(drawer).toBeVisible();
    for (const href of ["/", "/aboutme", "/blog", "/gallery", "/get-in-touch", "/askme"]) {
      await expect(drawer.locator('a[href="' + href + '"]')).toBeVisible();
    }

    const initialTheme = await page.evaluate(() => document.documentElement.dataset.theme);
    const expectedNext = initialTheme === "dark" ? "light" : "dark";
    await drawer.locator(".island-utility-actions button", { hasText: /^(Light|Dark)$/ }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", expectedNext);
    await expect.poll(() => page.evaluate(() => window.localStorage.getItem("serazul-theme"))).toBe(expectedNext);
  });
}

for (const [mode, width, height] of [
  ["phone", 390, 844],
  ["small phone", 320, 700],
  ["tablet", 768, 1024]
]) {
  test(mode + ": Dynamic Island navigation and theme switching work without old menu", async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    await expect(page.locator(".menu-orb")).toHaveCount(0);
    await expect(page.locator("#portfolio-menu")).toHaveCount(0);
    await expect(page.locator(".theme-toggle")).toHaveCount(0);

    const island = page.locator(".site-island");
    const toggle = island.locator(".island-toggle");
    const drawer = page.locator("#site-island-drawer");
    await expect(island).toBeVisible();

    for (const route of ["/aboutme", "/blog", "/gallery", "/get-in-touch", "/askme"]) {
      await toggle.click();
      await expect(island).toHaveClass(/is-expanded/);
      await drawer.locator('a[href="' + route + '"]').click();
      await expect(page).toHaveURL(new RegExp(route + "/?$"));
      await expect(page.locator("#main")).toBeVisible();

      // Same-route taps must collapse the Dynamic Island drawer cleanly.
      await toggle.click();
      await expect(island).toHaveClass(/is-expanded/);
      await drawer.locator('a[href="' + route + '"]').click();
      await expect(island).not.toHaveClass(/is-expanded/);

      await toggle.click();
      await drawer.locator('a[href="/"]').click();
      await expect(page).toHaveURL(/\/$/);
      await expect(island).not.toHaveClass(/is-expanded/);
    }

    await toggle.click();
    await drawer.locator('a[href="/"]').click();
    await expect(island).not.toHaveClass(/is-expanded/);
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeLessThan(10);

    // Light/dark mode toggle works from Dynamic Island and persists across reload.
    await toggle.click();
    const initialTheme = await page.evaluate(() => document.documentElement.dataset.theme);
    const nextTheme = initialTheme === "dark" ? "light" : "dark";
    await drawer.locator(".island-utility-actions button", { hasText: /^(Light|Dark)$/ }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", nextTheme);
    const expectedColor = nextTheme === "dark" ? "#151e1a" : "#f7f6ef";
    await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute("content", expectedColor);
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-theme", nextTheme);
    await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute("content", expectedColor);
  });
}

test("direct URLs serve prerendered HTML, old HTML output is removed, and contact email is updated", async ({ page }) => {
  await page.route("https://serazul-backend.vercel.app/api/public/settings", route =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      headers: { "access-control-allow-origin": "*" },
      body: JSON.stringify({ contact_email: "hello@serazulh.com" })
    })
  );

  for (const route of ["/aboutme/", "/blog/", "/gallery/", "/get-in-touch/"]) {
    const response = await page.goto(route);
    expect(response?.status()).toBe(200);
    await expect(page.locator("#main")).toBeVisible();
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", "https://serazulh.com" + route.slice(0, -1));
  }
  await page.getByRole("button",{name:"SEND TO ME"}).click();
  await expect(page.locator('#contact-mail-panel')).toBeVisible();
  await expect(page.getByLabel("Your email")).toBeVisible();

  for (const oldPath of ["about.html","gallery.html"]) {
    expect(existsSync(join(process.cwd(),"dist",oldPath))).toBe(false);
  }
});

test("dashboard entry redirects to the existing authenticated Vercel login", async () => {
  const html = readFileSync(join(process.cwd(), "dist", "hoquepapamama", "index.html"), "utf8");
  const destination = "https://serazul-admin-serazulhoque.vercel.app/admin.html?entry=portfolio";
  expect(html).toContain('http-equiv="refresh"');
  expect(html).toContain(destination);
  expect(html).toContain('rel="noreferrer"');
  expect(html).not.toContain("hoque15062002");
});


for (const [mode, width, height] of [
  ["desktop", 1440, 900],
  ["mobile", 390, 844],
  ["small phone", 320, 700]
]) {
  test(mode + ": complete About Me replaces the homepage introduction", async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    const main = page.locator("#main");
    await expect(main.locator(":scope > .home-about-content")).toBeVisible();
    const start = main.locator(":scope > :first-child");
    await expect(start).toHaveClass(/home-about-content/);
    await expect(start.locator(".about-section")).toBeVisible();
    await expect(start.locator(".about-main h1")).toBeVisible();
    // The introduction now uses one dashboard field and one readable column.
    await expect(start.locator('[data-edit-key="about_introduction"]').first()).not.toBeEmpty();
    await expect(start.locator(".home-about-portrait .hero-photo")).toBeVisible();
    await expect(start.locator("#education")).toHaveCount(1);
    await expect(start.locator("#experience")).toHaveCount(1);
    await expect(main.locator(".hero, .hero-intro, .intro-strip")).toHaveCount(0);
    await expect(main.locator("#experience")).toHaveCount(1);
    await expect(main.locator(".customizable-home-layout")).toBeVisible();
    if (width <= 390) {
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
    }
    const homeAbout = await start.locator(".about-main").innerText();
    await page.goto("/aboutme/");
    await expect(page.locator(".about-main h2")).toBeVisible();
    expect(await page.locator(".about-main").innerText()).toBe(homeAbout);
    if (width <= 390) {
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
    }
  });
}


test("contact page retains email form without visitor thoughts", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto("/get-in-touch/");
  const first=page.getByRole("button",{name:"SEND TO ME"});
  await expect(page.getByRole("link",{name:"Leave a Thought"})).toHaveCount(0);
  await expect(first).toBeVisible();
  await first.click();
  await expect(page.locator("#contact-mail-panel")).toBeVisible();
  await page.getByLabel("Your name").fill("Example Visitor");
  await page.getByLabel("Your email").fill("example@example.com");
  await page.getByLabel("Subject").fill("Project enquiry");
  await page.getByLabel("Message").fill("Hello, this is a test message.");
  let received=false;
  await page.route("https://formsubmit.co/ajax/hello%40serazulh.com",async route=>{
    const body=route.request().postDataJSON();
    expect(body).toMatchObject({
      name:"Example Visitor",email:"example@example.com",
      subject:"Project enquiry",message:"Hello, this is a test message."
    });
    received=true;
    await route.fulfill({status:200,contentType:"application/json",headers:{"access-control-allow-origin":"*"},body:'{"success":true}'});
  });
  await page.getByRole("button",{name:"Send message"}).click();
  await expect(page.getByRole("status")).toContainText("submitted for email delivery");
  expect(received).toBe(true);
});

test("homepage contact keeps the email form and no visitor note",async ({page})=>{
  await page.goto("/");
  const contact=page.locator("#contact");
  await expect(contact.getByRole("button",{name:"SEND TO ME"})).toBeVisible();
  await expect(contact.getByRole("link",{name:"Leave a Thought"})).toHaveCount(0);
  await expect(page.locator("#visitor-wall, #visitor-compose")).toHaveCount(0);
  await contact.getByRole("button",{name:"SEND TO ME"}).click();
  await expect(contact.locator("#contact-mail-panel")).toBeVisible();
});

test("email form reports delivery-service failure without claiming success",async ({page})=>{
  await page.goto("/get-in-touch/");
  let received=false;
  await page.route("https://formsubmit.co/ajax/hello%40serazulh.com",route => {
    received=true;
    return route.fulfill({status:503,contentType:"application/json",headers:{"access-control-allow-origin":"*"},body:'{"success":false}'});
  });
  await page.getByRole("button",{name:"SEND TO ME"}).click();
  await page.getByLabel("Your name").fill("Example Visitor");
  await page.getByLabel("Your email").fill("example@example.com");
  await page.getByLabel("Subject").fill("Hello");
  await page.getByLabel("Message").fill("A note for testing.");
  await page.getByRole("button",{name:"Send message"}).click();
  await expect(page.locator(".contact-mail-feedback")).toContainText("could not submit");
  await expect(page.getByLabel("Message")).toHaveValue("A note for testing.");
  expect(received).toBe(true);
});


test("Dynamic Island stays above contact button after phone rotation", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const island = page.locator(".site-island");
  const button = page.locator("#contact").getByRole("button", { name: "SEND TO ME" });
  for (const size of [{ width: 844, height: 390 }, { width: 390, height: 844 }]) {
    await page.setViewportSize(size);
    await button.evaluate(el => {
      document.documentElement.style.scrollBehavior = "auto";
      window.scrollBy(0, el.getBoundingClientRect().top - 12);
    });
    await expect(island).toHaveClass(/is-compact/);
    await expect.poll(() => island.evaluate(el => {
      const a = el.getBoundingClientRect();
      const b = document.querySelector("#contact button").getBoundingClientRect();
      const left = Math.max(a.left, b.left), right = Math.min(a.right, b.right);
      const top = Math.max(a.top, b.top), bottom = Math.min(a.bottom, b.bottom);
      if (right <= left || bottom <= top) return false;
      return el.contains(document.elementFromPoint((left + right) / 2, (top + bottom) / 2));
    })).toBe(true);
  }
});
