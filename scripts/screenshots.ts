/**
 * Genera las capturas que se usan en el README y en la documentación.
 *
 * Requisitos:
 *   - Servidor levantado (por defecto http://localhost:3000).
 *   - Base de datos migrada y sembrada (`npm run db:seed`).
 *
 * Uso:
 *   npm run screenshots
 *   SCREENSHOTS_BASE_URL=http://localhost:3100 npm run screenshots
 */
import { mkdir } from "node:fs/promises";
import path from "node:path";
import { chromium, type Page } from "@playwright/test";
import { addDays } from "date-fns";
import { formatInTimeZone } from "date-fns-tz";

const BASE_URL = (process.env.SCREENSHOTS_BASE_URL ?? "http://localhost:3000").replace(
  /\/$/,
  "",
);
const OUTPUT_DIR = path.resolve("docs/screenshots");
const TZ = "America/Argentina/Buenos_Aires";

function shot(page: Page, name: string, options: { fullPage?: boolean } = {}) {
  return page.screenshot({
    path: path.join(OUTPUT_DIR, name),
    fullPage: options.fullPage ?? false,
    animations: "disabled",
  });
}

async function loginAs(page: Page, role: "Admin" | "Cliente") {
  await page.goto(`${BASE_URL}/login`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: `Usar ${role}` }).click();
  await page.getByRole("button", { name: "Ingresar" }).click();
  await page.waitForURL(role === "Cliente" ? "**/dashboard" : "**/admin");
  await page.waitForLoadState("networkidle");
}

function futureDayKey(offset: number) {
  return formatInTimeZone(addDays(new Date(), offset), TZ, "yyyy-MM-dd");
}

async function main() {
  await mkdir(OUTPUT_DIR, { recursive: true });
  const browser = await chromium.launch();

  const desktop = {
    viewport: { width: 1440, height: 960 },
    deviceScaleFactor: 1,
  };

  // ---- Público -------------------------------------------------------------
  const publicContext = await browser.newContext(desktop);
  const publicPage = await publicContext.newPage();
  await publicPage.goto(`${BASE_URL}/`, { waitUntil: "networkidle" });
  await shot(publicPage, "01-landing.png");

  await publicPage.goto(`${BASE_URL}/login`, { waitUntil: "networkidle" });
  await shot(publicPage, "02-login.png");
  await publicContext.close();

  // ---- Cliente: reserva y agenda ------------------------------------------
  const clientContext = await browser.newContext(desktop);
  const clientPage = await clientContext.newPage();

  await loginAs(clientPage, "Cliente");
  await shot(clientPage, "08-client-dashboard.png");

  await clientPage.goto(`${BASE_URL}/book`, { waitUntil: "networkidle" });
  await clientPage.getByRole("button", { name: /Corte y styling/ }).click();
  await shot(clientPage, "03-booking-service.png");

  await clientPage.getByRole("button", { name: "Continuar" }).click();
  await clientPage
    .getByRole("heading", { name: "¿Con quién querés atenderte?" })
    .waitFor();
  await shot(clientPage, "04-booking-staff.png");

  await clientPage.getByRole("button", { name: "Continuar" }).click();
  await clientPage.getByRole("heading", { name: "Elegí fecha y horario" }).waitFor();

  let found = false;
  for (let offset = 12; offset <= 20 && !found; offset += 1) {
    await clientPage.locator(`[data-date="${futureDayKey(offset)}"]`).click();
    await clientPage
      .locator("[data-time]")
      .first()
      .or(clientPage.getByText("No hay horarios ese día"))
      .waitFor({ timeout: 10_000 });
    found = (await clientPage.locator("[data-time]").count()) > 0;
  }
  if (!found) throw new Error("No se encontraron horarios libres para la captura");

  await shot(clientPage, "05-booking-schedule.png");

  await clientPage.locator("[data-time]").first().click();
  await clientPage.getByRole("button", { name: "Continuar" }).click();
  await clientPage.getByRole("heading", { name: "Confirmá tu turno" }).waitFor();
  await clientPage.locator("#notes").fill("Reserva de demostración para el portfolio.");
  await shot(clientPage, "06-booking-confirm.png");

  const responsePromise = clientPage.waitForResponse(
    (response) =>
      response.url().includes("/api/appointments") &&
      response.request().method() === "POST",
  );
  await clientPage.getByRole("button", { name: "Confirmar turno" }).click();
  const response = await responsePromise;
  const payload = (await response.json()) as {
    data?: { appointment?: { id: string } };
  };
  await clientPage.getByRole("heading", { name: "¡Turno confirmado!" }).waitFor();
  await shot(clientPage, "07-booking-success.png");

  // Limpieza: cancelamos el turno de demostración para no ensuciar la agenda.
  const appointmentId = payload.data?.appointment?.id;
  if (appointmentId) {
    const cancel = await clientPage.request.patch(
      `${BASE_URL}/api/appointments/${appointmentId}`,
      { data: { status: "CANCELLED", reason: "Captura de pantalla" } },
    );
    if (!cancel.ok()) {
      console.warn(`No se pudo cancelar el turno de demo (${cancel.status()})`);
    }
  }
  await clientContext.close();

  // ---- Admin ---------------------------------------------------------------
  const adminContext = await browser.newContext(desktop);
  const adminPage = await adminContext.newPage();
  await loginAs(adminPage, "Admin");

  await adminPage.getByRole("heading", { name: "Agenda de hoy" }).waitFor();
  await shot(adminPage, "09-admin-overview.png");

  await adminPage.goto(`${BASE_URL}/admin/appointments`, { waitUntil: "networkidle" });
  await shot(adminPage, "10-admin-appointments.png");

  await adminPage.goto(`${BASE_URL}/admin/services`, { waitUntil: "networkidle" });
  await shot(adminPage, "11-admin-services.png");

  await adminPage.goto(`${BASE_URL}/admin/staff`, { waitUntil: "networkidle" });
  await shot(adminPage, "12-admin-staff.png");
  await adminContext.close();

  // ---- Mobile --------------------------------------------------------------
  const mobileContext = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
  });
  const mobilePage = await mobileContext.newPage();
  await mobilePage.goto(`${BASE_URL}/`, { waitUntil: "networkidle" });
  await shot(mobilePage, "13-mobile-landing.png");
  await mobileContext.close();

  await browser.close();
  console.log(`Capturas generadas en ${OUTPUT_DIR}`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
