import { expect, test } from "@playwright/test";

test("search filters results and can be cleared on mobile", async ({ page }) => {
  await page.goto("/search");

  const searchInput = page.getByRole("textbox", { name: "Rechercher" });
  await expect(searchInput).toBeVisible();
  await searchInput.fill("nexus-e2e-no-matching-result");
  await expect(page.getByText("Aucun résultat", { exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Effacer la recherche" }).click();
  await expect(searchInput).toHaveValue("");
  await expect(page.getByText("Aucun résultat", { exact: true })).toHaveCount(0);
});
