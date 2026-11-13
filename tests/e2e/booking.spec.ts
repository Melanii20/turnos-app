import { expect, test, type Page } from "@playwright/test";
import { addDays } from "date-fns";
import { formatInTimeZone } from "date-fns-tz";

const TZ = "America/Argentina/Buenos_Aires";

async function loginAs(page: Page, role: "Admin" | "Cliente" | "Profesional") {
  await page.goto("/login");
  await page.getByRole("button", { name: `Usar ${role}` }).click();
  await page.getByRole("button", { name: "Ingresar" }).click();
  await page.waitForURL(role === "Cliente" ? "**/dashboard" : "**/admin");
}

function futureDayKey(offset: number) {
  return formatInTimeZone(addDays(new Date(), offset), TZ, "yyyy-MM-dd");
}

test.describe("Aurea Studio", () => {
  test("la landing pública muestra la propuesta y el CTA de reserva", async ({
    page,
  }) => {
    await page.goto("/");

    await expect(page.locator("h1")).toContainText("próximo turno");
    await expect(
      page.getByRole("link", { name: "Reservar mi turno" }).first(),
    ).toBeVisible();
    await expect(page.getByText("Turnos superpuestos")).toBeVisible();
  });

  test("el admin inicia sesión y ve el panel operativo", async ({ page }) => {
    await loginAs(page, "Admin");

    await expect(page).toHaveURL(/\/admin$/);
    await expect(page.getByText("Panel de administración")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Agenda de hoy" })).toBeVisible();

    await page.goto("/admin/appointments");
    await expect(
      page.getByRole("heading", { name: "Turnos", exact: true }),
    ).toBeVisible();
    await expect(page.getByText(/\d+ turnos/).first()).toBeVisible();
  });

  test("un cliente reserva un turno de punta a punta", async ({ page }) => {
    await loginAs(page, "Cliente");
    await page.goto("/book");

    // Paso 1: servicio
    await expect(
      page.getByRole("heading", { name: "¿Qué servicio querés?" }),
    ).toBeVisible();
    await page.getByRole("button", { name: /Corte y styling/ }).click();
    await page.getByRole("button", { name: "Continuar" }).click();

    // Paso 2: profesional (cualquiera disponible)
    await expect(
      page.getByRole("heading", { name: "¿Con quién querés atenderte?" }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Continuar" }).click();

    // Paso 3: fecha y horario. Buscamos el primer día con horarios libres.
    await expect(
      page.getByRole("heading", { name: "Elegí fecha y horario" }),
    ).toBeVisible();

    let found = false;
    for (let offset = 10; offset <= 20 && !found; offset += 1) {
      await page.locator(`[data-date="${futureDayKey(offset)}"]`).click();
      await expect(
        page.locator("[data-time]").first().or(page.getByText("No hay horarios ese día")),
      ).toBeVisible({
        timeout: 10_000,
      });
      found = (await page.locator("[data-time]").count()) > 0;
    }
    expect(
      found,
      "debería haber al menos un horario libre en la ventana de reserva",
    ).toBe(true);

    await page.locator("[data-time]").first().click();
    await page.getByRole("button", { name: "Continuar" }).click();

    // Paso 4: confirmación
    await expect(page.getByRole("heading", { name: "Confirmá tu turno" })).toBeVisible();
    await page.getByRole("button", { name: "Confirmar turno" }).click();

    await expect(page.getByRole("heading", { name: "¡Turno confirmado!" })).toBeVisible();
    await expect(page.getByText("Corte y styling").first()).toBeVisible();

    // El turno aparece en la agenda del cliente.
    await page.getByRole("link", { name: "Ver mi agenda" }).click();
    await page.waitForURL("**/dashboard");
    await expect(page.getByRole("heading", { name: /Hola,/ })).toBeVisible();
  });

  test("un cliente no puede entrar al panel de administración", async ({ page }) => {
    await loginAs(page, "Cliente");
    await page.goto("/admin");

    await expect(page).toHaveURL(/\/dashboard\?forbidden=1/);
  });
});
