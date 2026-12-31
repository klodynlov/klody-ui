/**
 * L'en-tête tient dans la fenêtre, à toutes les largeurs.
 *
 * Vécu le 2026-12-31 : à 1200 px — la largeur PAR DÉFAUT de l'app
 * (tauri.conf.json) — « + Nouvelle » sortait de l'écran et « Studio des
 * modèles » s'écrivait sur trois lignes. Le repli n'existait que sous 1000 px,
 * et aucun test ne regardait entre les deux.
 */
import { test, expect } from "@playwright/test";
import { emitWs, installFakeWebSocket, stubRest, waitForWsReady } from "./fixtures";

const LONG = "Un paragraphe assez long pour remplir toute la largeur du fil de discussion. ".repeat(60);

for (const width of [1000, 1060, 1061, 1100, 1150, 1151, 1200, 1280, 1366, 1440, 1720]) {
  test(`en-tête complet à ${width}px`, async ({ page }) => {
    const erreurs: string[] = [];
    page.on("pageerror", e => erreurs.push(e.message));
    await page.setViewportSize({ width, height: 780 });
    await stubRest(page, { model: "Quotidien · Venus 35B", models: ["Quotidien · Venus 35B"], libraryBrainUp: true,
      sessions: [{ id: "s1", title: "31/12 18:47 — audit des tournées", messages: 24, modified: 1798740000, preview: "" }] });
    await installFakeWebSocket(page);
    await page.goto("/");
    await waitForWsReady(page);
    await expect(page.getByPlaceholder(/Message…/)).toBeEnabled();
    await emitWs(page, {
      type: "session_loaded", session_id: "s1", model: "Quotidien · Venus 35B",
      messages: Array.from({ length: 44 }, (_, i) => ({ role: i % 2 ? "assistant" : "user", content: LONG })),
    });
    await emitWs(page, { type: "message_stats", latency_s: 2.4, tokens: 120, total_tokens: 18700, context_window: 131100 });
    await emitWs(page, { type: "status", session_id: "s1", model: "Quotidien · Venus 35B", messages: 44 });
    expect(erreurs).toEqual([]);
    await expect(page.getByText("18.7k/131.1k")).toBeVisible();

    if (process.env.CAPTURES) await page.screenshot({ path: `${process.env.CAPTURES}/entete-${width}.png` });

    const mesures = await page.locator(".app-header").evaluate(h => ({
      deborde: h.scrollWidth - h.clientWidth,
      enfants: [...h.children].filter(e => e.getClientRects().length).map(e => {
        const r = e.getBoundingClientRect();
        return { texte: (e.textContent ?? "").slice(0, 24), droite: r.right, hauteur: r.height };
      }),
    }));
    expect(mesures.deborde).toBeLessThanOrEqual(0);
    for (const e of mesures.enfants) {
      expect(e.droite, e.texte).toBeLessThanOrEqual(width);
      expect(e.hauteur, `${e.texte} sur une ligne`).toBeLessThanOrEqual(34);
    }
    // Le bouton « remonter » vit dans la marge : il ne couvre jamais le texte.
    const haut = page.getByTitle("Remonter au début");
    await expect(haut).toBeVisible();
    const bouton = (await haut.boundingBox())!;
    const texte = (await page.getByText(/Un paragraphe assez long/).last().boundingBox())!;
    expect(bouton.x).toBeGreaterThanOrEqual(texte.x + texte.width);

    // Le titre d'une session se lit : les actions ne mangent pas sa ligne.
    const titre = (await page.getByRole("complementary").getByText("31/12 18:47 — audit des tournées", { exact: true }).boundingBox())!;
    expect(titre.width).toBeGreaterThan(180);
  });
}
