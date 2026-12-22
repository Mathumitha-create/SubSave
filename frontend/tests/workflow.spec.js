import { test, expect } from "@playwright/test";
test("demo dashboard, navigation, simulator, theme, and mobile layout", async ({
  page,
}) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Your subscriptions. Under control." }),
  ).toBeVisible();
  await expect(page.locator(".hero-illustration")).toBeVisible();
  await page.locator(".hero-illustration").evaluate((image) => image.decode());
  await page.screenshot({
    path: "../docs/screenshots/landing.png",
    fullPage: true,
  });
  await page.getByRole("button", { name: "Try demo" }).click();
  await expect(
    page.getByRole("heading", { name: "A clearer picture, Alex." }),
  ).toBeVisible();
  await expect(page.getByText("DEMO WORKSPACE")).toBeVisible();
  await page.screenshot({
    path: "../docs/screenshots/dashboard.png",
    fullPage: true,
  });
  await page.getByRole("link", { name: "My subscriptions" }).click();
  await expect(
    page.getByRole("heading", { name: "My subscriptions" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Table view" }).click();
  await expect(
    page.getByRole("columnheader", { name: "MONTHLY ESTIMATE" }),
  ).toBeVisible();
  await page.getByRole("link", { name: /Waste detector/ }).click();
  await expect(
    page.getByRole("heading", { name: "What if I cancel?" }),
  ).toBeVisible();
  await page
    .locator(".simulation-option")
    .first()
    .getByRole("checkbox")
    .check();
  await expect(page.locator(".simulation-total")).toBeVisible();
  for (const [link, heading] of [
    ["Renewal calendar", "Renewal calendar"],
    ["Spending analytics", "Spending analytics"],
    ["Savings goals", "Savings goals"],
    ["Notifications", "Notifications"],
    ["Settings", "Settings"],
  ]) {
    await page.getByRole("link", { name: link, exact: true }).click();
    await expect(
      page.getByRole("heading", { name: heading, exact: true }),
    ).toBeVisible();
  }
  await page.getByRole("button", { name: "Collapse sidebar" }).click();
  await expect(page.locator(".workspace")).toHaveClass(/collapsed/);
  await page.getByRole("button", { name: "Expand sidebar" }).click();
  await page.getByRole("button", { name: "Account menu" }).click();
  await expect(
    page.getByRole("link", { name: "Profile & settings" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Account menu" }).click();
  await page.getByRole("button", { name: "Toggle color theme" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.getByRole("button", { name: "Toggle color theme" }).click();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "Open menu" }).click();
  await page.getByRole("link", { name: "Overview", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "A clearer picture, Alex." }),
  ).toBeVisible();
  await page.screenshot({
    path: "../docs/screenshots/mobile.png",
    fullPage: true,
  });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBeTruthy();
  expect(errors).toEqual([]);
});
test("new user adds, edits, records usage, and deletes a subscription", async ({
  page,
}) => {
  await page.goto("/register");
  await page.getByLabel("Full name").fill("Workflow User");
  await page
    .getByLabel("Email address")
    .fill(`workflow-${Date.now()}@example.test`);
  await page
    .getByLabel("Password", { exact: true })
    .fill("Workflow-password-123");
  await page.getByLabel("Confirm password").fill("Workflow-password-123");
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(
    page.getByRole("heading", { name: "A clearer picture, Workflow." }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Add subscription" }).click();
  await page.getByRole("button", { name: "Netflix", exact: true }).click();
  await page.getByLabel("Amount (INR)").fill("649");
  await page
    .getByLabel("Next renewal / trial end")
    .fill(new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10));
  await page.getByRole("button", { name: "Save subscription" }).click();
  await expect(page.getByRole("dialog")).not.toBeVisible();
  await page.getByRole("link", { name: "My subscriptions" }).click();
  await expect(
    page.getByRole("heading", { name: "Netflix", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Mark as used" }).click();
  await expect(page.getByText(/₹649(?:\.00)? \/ use/)).toBeVisible();
  await page.getByRole("button", { name: "Edit Netflix" }).click();
  await page.getByLabel("Amount (INR)").fill("699");
  await page.getByRole("button", { name: "Save subscription" }).click();
  await expect(page.getByText("₹699", { exact: false }).first()).toBeVisible();
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Delete Netflix" }).click();
  await expect(
    page.getByRole("heading", { name: "No subscriptions here yet" }),
  ).toBeVisible();
});

test("backend failure is shown and retry loads real data", async ({ page }) => {
  await page.goto("/");
  await page.route("**/api/dashboard/summary", (r) =>
    r.fulfill({
      status: 503,
      contentType: "application/json",
      body: JSON.stringify({ message: "Temporary test outage" }),
    }),
  );
  await page.getByRole("button", { name: "Try demo" }).click();
  await expect(
    page.getByRole("heading", { name: "We couldn’t load your workspace." }),
  ).toBeVisible();
  await page.unroute("**/api/dashboard/summary");
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(
    page.getByRole("heading", { name: "A clearer picture, Alex." }),
  ).toBeVisible();
});
