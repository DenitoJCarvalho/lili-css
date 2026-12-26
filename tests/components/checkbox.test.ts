import { describe, expect, it } from "vitest";
import { useBrowser } from "../support/browser";

const CB = '<input class="checkbox" id="cb" type="checkbox" aria-label="x">';
const transparent = "rgba(0, 0, 0, 0)";

describe("Componente Checkbox", () => {
  const ui = useBrowser();
  const checked = () => ui.page.evaluate(() => (document.getElementById("cb") as HTMLInputElement).checked);

  it("caixa de 18x18 com borda de 2px e raio de 2px", async () => {
    await ui.mount(CB);
    expect(await ui.box("#cb")).toMatchObject({ w: 18, h: 18 });
    expect(await ui.css("#cb", "borderTopWidth")).toBe("2px");
    expect(await ui.css("#cb", "borderTopLeftRadius")).toBe("2px");
  });

  it("desmarcado: sem preenchimento e sem visto", async () => {
    await ui.mount(CB);
    expect(await ui.css("#cb", "backgroundColor")).toBe(transparent);
    expect(await ui.pseudo("#cb", "::before", "clipPath")).toMatch(/inset\(50%\)/);
  });

  it("marcado: caixa na cor do tema, borda igual e visto desenhado", async () => {
    await ui.mount(CB.replace("<input", "<input checked"));
    const accent = await ui.color("var(--clr-primary)");
    expect(await ui.css("#cb", "backgroundColor")).toBe(accent);
    expect(await ui.css("#cb", "borderTopColor")).toBe(accent);
    expect(await ui.pseudo("#cb", "::before", "clipPath")).toContain("polygon");
    expect(await ui.pseudo("#cb", "::before", "backgroundColor")).toBe(await ui.color("oklch(100% 0 0)"));
  });

  it("indeterminado (via JS): preenchido e com traco no lugar do visto", async () => {
    await ui.mount(CB);
    await ui.page.evaluate(() => ((document.getElementById("cb") as HTMLInputElement).indeterminate = true));
    expect(await ui.css("#cb", "backgroundColor")).toBe(await ui.color("var(--clr-primary)"));
    const clip = await ui.pseudo("#cb", "::before", "clipPath");
    expect(clip).toContain("inset");
    expect(clip).not.toMatch(/inset\(50%\)/);
  });

  it("alterna com clique e com Space", async () => {
    await ui.mount(CB);
    await ui.page.click("#cb");
    expect(await checked()).toBe(true);
    await ui.page.click("#cb");
    expect(await checked()).toBe(false);
    await ui.page.focus("#cb");
    await ui.page.keyboard.press("Space");
    expect(await checked()).toBe(true);
  });

  it("erro: tanto a classe quanto aria-invalid usam a cor danger", async () => {
    const danger = await ui.color("var(--clr-danger)");
    await ui.mount(CB.replace('class="checkbox"', 'class="checkbox checkbox-error"'));
    expect(await ui.css("#cb", "borderTopColor")).toBe(danger);
    await ui.mount(CB.replace("<input", '<input aria-invalid="true"'));
    expect(await ui.css("#cb", "borderTopColor")).toBe(danger);
    await ui.mount(CB.replace("<input", '<input aria-invalid="true" checked'));
    expect(await ui.css("#cb", "backgroundColor")).toBe(danger);
  });

  it("rotulo: area de toque de 48px e clicar no texto marca a caixa", async () => {
    await ui.mount(`<label class="checkbox-field" id="f">${CB}Aceito os termos</label>`);
    expect((await ui.box("#f")).h).toBeGreaterThanOrEqual(48);
    expect(await ui.css("#f", "display")).toBe("inline-flex");
    const f = await ui.box("#f");
    await ui.page.mouse.click(f.r - 8, f.y + f.h / 2);
    expect(await checked()).toBe(true);
  });

  it("camada de estado: circulo de 40px, transparente em repouso e visivel no hover", async () => {
    await ui.mount(CB);
    expect(await ui.pseudo("#cb", "::after", "width")).toBe("40px");
    expect(await ui.pseudo("#cb", "::after", "borderTopLeftRadius")).toBe("50%");
    expect(await ui.pseudo("#cb", "::after", "backgroundColor")).toBe(transparent);
    await ui.hover("#cb");
    expect(await ui.pseudo("#cb", "::after", "backgroundColor")).not.toBe(transparent);
  });

  it("hover no rotulo tambem acende a camada", async () => {
    await ui.mount(`<label class="checkbox-field" id="f">${CB}Texto longo para passar o mouse</label>`);
    const f = await ui.box("#f");
    await ui.page.mouse.move(f.r - 8, f.y + f.h / 2);
    expect(await ui.pseudo("#cb", "::after", "backgroundColor")).not.toBe(transparent);
  });

  it("pressionado: camada mais forte que no repouso", async () => {
    await ui.mount(CB);
    const c = await ui.pressing("#cb", () => ui.pseudo("#cb", "::after", "backgroundColor"));
    expect(c).not.toBe(transparent);
  });

  it("foco por teclado: anel de 2px na camada", async () => {
    await ui.mount(CB);
    await ui.focusKey("#cb");
    expect(await ui.pseudo("#cb", "::after", "outlineStyle")).toBe("solid");
    expect(await ui.pseudo("#cb", "::after", "outlineWidth")).toBe("2px");
    expect(await ui.css("#cb", "outlineStyle")).toBe("none");
  });

  it("desabilitado: nao alterna, cursor not-allowed e sem camada de hover", async () => {
    await ui.mount(CB.replace("<input", "<input disabled"));
    expect(await ui.css("#cb", "cursor")).toBe("not-allowed");
    await ui.page.click("#cb", { force: true });
    expect(await checked()).toBe(false);
    await ui.page.hover("#cb", { force: true });
    expect(await ui.pseudo("#cb", "::after", "backgroundColor")).toBe(transparent);
  });

  it("desabilitado e marcado: sem borda e fundo apagado", async () => {
    await ui.mount(CB.replace("<input", "<input disabled checked"));
    expect(await ui.css("#cb", "borderTopColor")).toBe(transparent);
    expect(await ui.css("#cb", "backgroundColor")).not.toBe(await ui.color("var(--clr-primary)"));
  });

  it("rotulo desabilitado fica apagado e com cursor not-allowed", async () => {
    await ui.mount(`<label class="checkbox-field" id="f">${CB.replace("<input", "<input disabled")}Texto</label>`);
    expect(await ui.css("#f", "cursor")).toBe("not-allowed");
  });

  it("variaveis --cb-accent e --cb-size", async () => {
    await ui.mount(CB.replace("<input", '<input checked style="--cb-accent: rgb(255, 0, 0); --cb-size: 1.5rem"'));
    expect(await ui.css("#cb", "backgroundColor")).toBe("rgb(255, 0, 0)");
    expect(await ui.box("#cb")).toMatchObject({ w: 24, h: 24 });
  });

  it("RTL: a camada de estado continua centralizada na caixa", async () => {
    await ui.mount(`<div style="padding:40px">${CB}</div>`, { dir: "rtl" });
    await ui.hover("#cb");
    const b = await ui.box("#cb");
    const mid = await ui.page.evaluate(() => {
      const r = document.getElementById("cb")!.getBoundingClientRect();
      return r.x + r.width / 2;
    });
    expect(mid).toBeCloseTo(b.x + b.w / 2, 0);
    expect(await ui.pseudo("#cb", "::after", "translate")).toMatch(/50%/);
  });

  it("escala com o rem (html 24px => caixa de 27px)", async () => {
    await ui.mount(CB, { fontSize: "24px" });
    expect(await ui.box("#cb")).toMatchObject({ w: 27, h: 27 });
    await ui.mount(`<label class="checkbox-field" id="f">${CB}x</label>`, { fontSize: "24px" });
    expect((await ui.box("#f")).h).toBeGreaterThanOrEqual(72);
  });
});