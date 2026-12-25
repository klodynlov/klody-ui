import { test, expect } from "@playwright/test";
import { installFakeWebSocket, stubRest, waitForWsReady, emitWs, getWsSent } from "./fixtures";

const draft = "Sans modifier les fichiers ni appeler d’outil, analyse les dépendances, les risques de panne et propose une architecture. Cas fictif confidentiel.";
for (const mode of ["auto", "manuel", "indisponible"]) {
  test("Préparation locale en mode " + mode, async ({ page }) => {
    await installFakeWebSocket(page);
    await stubRest(page, { models: mode === "indisponible" ? [] : ["Collaboration · Qwen + Nano"] });
    const status = page.waitForResponse(resp => resp.url().endsWith("/api/status"));
    await page.goto("/");
    await status;
    await waitForWsReady(page);
    await emitWs(page, { type: "session_init", session_id: "essai", model: mode === "manuel" ? "nano" : "auto" });
    const input = page.getByPlaceholder(/Message…/);
    await input.fill("Bonjour");
    await input.fill("/help " + draft);
    await input.fill(draft.replace("Sans", "En"));
    expect((await getWsSent(page)).filter(e => e.type === "prepare_collaboration")).toEqual([]);
    await input.fill(draft);
    await input.fill(draft + " Nouvelle contrainte.");
    const sent = await getWsSent(page);
    expect(sent.filter(e => e.type === "prepare_collaboration")).toEqual(
      mode === "auto" ? [{ type: "prepare_collaboration" }] : []);
    expect(JSON.stringify(sent)).not.toContain("confidentiel");
    await input.press("Enter");
    expect((await getWsSent(page)).filter(e => e.type === "chat")).toHaveLength(1);
  });
}
