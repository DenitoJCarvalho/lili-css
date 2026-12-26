import { describe, expect, it } from "vitest";
import { useBrowser } from "../support/browser";

describe("Componente Badge", () => {
  const ui = useBrowser();

  it("badge com numero: 16px de altura, pilula, fundo danger e texto branco", async () => {
    await ui.mount('<span class="badge">3</span>');
    const b = await ui.box(".badge");
    expect(b.h).toBe(16);
    expect(await ui.css(".badge", "minWidth")).toBe("16px");
    // a largura do texto depende da fonte instalada na maquina
    expect(b.w).toBeGreaterThanOrEqual(16);
    expect(b.w).toBeLessThan(17);
    expect(await ui.css(".badge", "borderTopLeftRadius")).toBe("8px");
    expect(await ui.css(".badge", "backgroundColor")).toBe(await ui.color("var(--clr-danger)"));
    expect(await ui.css(".badge", "color")).toBe(await ui.color("oklch(100% 0 0)"));
    expect(await ui.css(".badge", "fontSize")).toBe("12px");
  });

  it("texto maior alarga o badge (99+), sem passar de 16px de altura", async () => {
    await ui.mount('<span class="badge">99+</span>');
    const b = await ui.box(".badge");
    expect(b.w).toBeGreaterThan(16);
    expect(b.h).toBe(16);
  });

  it("badge vazio some e nao ocupa espaco", async () => {
    await ui.mount('<span class="badge"></span>');
    expect(await ui.css(".badge", "display")).toBe("none");
  });

  it("badge-dot: bolinha de 6px, que continua aparecendo mesmo vazia", async () => {
    await ui.mount('<span class="badge badge-dot"></span>');
    expect(await ui.box(".badge")).toMatchObject({ w: 6, h: 6 });
    expect(await ui.css(".badge", "display")).not.toBe("none");
  });

  it.each([
    ["badge-primary", "--clr-primary"],
    ["badge-secondary", "--clr-secondary"],
    ["badge-success", "--clr-success"],
    ["badge-danger", "--clr-danger"],
    ["badge-warning", "--clr-warning"],
    ["badge-info", "--clr-info"],
  ])("cor %s usa a cor %s do tema", async (cls, token) => {
    await ui.mount(`<span class="badge ${cls}">1</span>`);
    expect(await ui.css(".badge", "backgroundColor")).toBe(await ui.color(`var(${token})`));
  });

  it("badge-warning usa texto escuro (contraste)", async () => {
    await ui.mount('<span class="badge badge-warning">1</span>');
    expect(await ui.css(".badge", "color")).toBe(await ui.color("var(--clr-dark)"));
  });

  it("cor por variavel: --badge-bg e --badge-fg", async () => {
    await ui.mount('<span class="badge" style="--badge-bg: rgb(255, 105, 180); --badge-fg: rgb(0, 0, 0)">1</span>');
    expect(await ui.css(".badge", "backgroundColor")).toBe("rgb(255, 105, 180)");
    expect(await ui.css(".badge", "color")).toBe("rgb(0, 0, 0)");
  });

  it("badge-anchor: o badge fica no canto de cima, a direita do icone", async () => {
    await ui.mount(
      '<span class="badge-anchor" style="width:24px;height:24px"><svg width="24" height="24"></svg><span class="badge">3</span></span>',
    );
    const a = await ui.box(".badge-anchor");
    const b = await ui.box(".badge");
    expect(await ui.css(".badge", "position")).toBe("absolute");
    expect(b.x).toBeCloseTo(a.x + 12, 0); // calc(100% - .75rem)
    expect(b.y).toBeCloseTo(a.y - 4, 0); // -0.25rem
  });

  it("badge-anchor em RTL: o badge vai para o lado esquerdo", async () => {
    await ui.mount(
      '<span class="badge-anchor" style="width:24px;height:24px"><svg width="24" height="24"></svg><span class="badge">3</span></span>',
      { dir: "rtl" },
    );
    const a = await ui.box(".badge-anchor");
    const b = await ui.box(".badge");
    expect(b.x + b.w / 2).toBeLessThan(a.x + a.w / 2);
  });

  it("escala com o rem (html 24px => badge de 24px)", async () => {
    await ui.mount('<span class="badge">3</span>', { fontSize: "24px" });
    const b = await ui.box(".badge");
    expect(b.h).toBe(24);
    expect(await ui.css(".badge", "minWidth")).toBe("24px");
    // a largura do texto depende da fonte instalada na maquina
    expect(b.w).toBeGreaterThanOrEqual(24);
    expect(b.w).toBeLessThan(25);
  });
});