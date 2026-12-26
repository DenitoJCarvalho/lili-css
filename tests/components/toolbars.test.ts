import { describe, expect, it } from "vitest";
import { useBrowser } from "../support/browser";

const transparent = "rgba(0, 0, 0, 0)";
const svg = `<svg viewBox="0 0 24 24"><path d="M4 4h16v16H4z"/></svg>`;
const item = (id: string, extra = "") => `<button class="toolbar-item" id="${id}" aria-label="${id}" ${extra}>${svg}</button>`;
const fab = (extra = "") => `<button class="toolbar-fab" id="fab" aria-label="Adicionar" ${extra}>${svg}</button>`;
const bar = (inner: string, cls = "", style = "") =>
  `<div style="padding:40px"><div style="width:400px;height:400px;display:flex;align-items:flex-start">
    <div class="toolbar ${cls}" id="t" role="toolbar" style="${style}">${inner}</div></div></div>`;

describe("Componente Toolbar", () => {
  const ui = useBrowser();
  const away = () => ui.page.mouse.move(1270, 790);
  const layer = (id: string) => ui.pseudo(id, "::after", "backgroundColor");
  const primary = () => ui.color("var(--clr-primary)");
  const white = () => ui.color("oklch(100% 0 0)");
  const bg = (id: string) => ui.css(id, "backgroundColor");
  const color = (id: string) => ui.css(id, "color");

  it("docked: largura toda, 64px de altura, 16px de respiro e itens distribuidos", async () => {
    await ui.mount(bar(item("a") + item("b")));
    expect(await ui.box("#t")).toMatchObject({ w: 400, h: 64 });
    expect(await ui.css("#t", "paddingLeft")).toBe("16px");
    expect(await ui.css("#t", "justifyContent")).toBe("space-around");
    expect(await bg("#t")).not.toBe(transparent);
  });

  it("item: circulo de 48px com icone de 24px, sem fundo", async () => {
    await ui.mount(bar(item("a")));
    expect(await ui.box("#a")).toMatchObject({ w: 48, h: 48 });
    expect(await ui.box("#a > svg")).toMatchObject({ w: 24, h: 24 });
    expect(await ui.css("#a", "borderTopLeftRadius")).toBe("50%");
    expect(await ui.css("#a", "cursor")).toBe("pointer");
    expect(await bg("#a")).toBe(transparent);
  });

  it.each(['aria-pressed="true"', 'aria-current="page"', 'aria-selected="true"'])("%s: item selecionado", async (attr) => {
    await ui.mount(bar(item("a", attr) + item("b")));
    expect(await color("#a")).toBe(await primary());
    expect(await bg("#a")).not.toBe(transparent);
    expect(await color("#b")).not.toBe(await primary());
  });

  it.each(['aria-pressed="false"', 'aria-current="false"', 'aria-selected="false"'])("%s: nao selecionado", async (attr) => {
    await ui.mount(bar(item("a", attr)));
    expect(await bg("#a")).toBe(transparent);
  });

  it.each(["ltr", "rtl"] as const)("%s: FAB de 56px no fim da barra docked", async (dir) => {
    await ui.mount(bar(item("a") + fab()), { dir });
    const t = await ui.box("#t");
    const f = await ui.box("#fab");
    expect([f.w, f.h]).toEqual([56, 56]);
    expect(dir === "ltr" ? t.r - f.r : f.x - t.x).toBe(16);
    expect(await bg("#fab")).toBe(await primary());
    expect(await color("#fab")).toBe(await white());
  });

  it("floating: pilula com sombra, largura do conteudo e 8px entre itens", async () => {
    await ui.mount(bar(item("a") + item("b"), "toolbar-floating"));
    // 8 + 48 + 8 + 48 + 8
    expect(await ui.box("#t")).toMatchObject({ w: 120, h: 64 });
    expect(await ui.css("#t", "borderTopLeftRadius")).toBe("32px");
    expect(await ui.css("#t", "boxShadow")).not.toBe("none");
  });

  it("vertical: coluna de 64px, FAB no fim", async () => {
    await ui.mount(bar(item("a") + item("b") + fab(), "toolbar-vertical", "height:300px"));
    const t = await ui.box("#t");
    expect(t.w).toBe(64);
    expect((await ui.box("#b")).y).toBeGreaterThan((await ui.box("#a")).b);
    expect(t.b - (await ui.box("#fab")).b).toBe(8);
  });

  it("pin-bottom: fixa a 16px do rodape, centralizada", async () => {
    for (const dir of ["ltr", "rtl"] as const) {
      await ui.mount(bar(item("a"), "toolbar-floating toolbar-pin-bottom"), { dir });
      const t = await ui.box("#t");
      expect(await ui.css("#t", "position")).toBe("fixed");
      expect(800 - t.b).toBe(16);
      expect(t.x + t.w / 2).toBeCloseTo(640, 0);
    }
  });

  it("vibrant: barra na cor do tema, icones brancos, selecionado e FAB invertidos", async () => {
    await ui.mount(bar(item("a") + item("b", 'aria-pressed="true"') + fab(), "toolbar-floating toolbar-vibrant"));
    expect(await bg("#t")).toBe(await primary());
    expect(await color("#a")).toBe(await white());
    for (const id of ["#b", "#fab"]) {
      expect(await bg(id)).toBe(await white());
      expect(await color(id)).toBe(await primary());
    }
  });

  it("hover e pressionado: camada de 8% e 10% na cor do icone", async () => {
    await ui.mount(bar(item("a") + fab()));
    await away();
    const tint = async (id: string, pct: number) => ui.color(`color-mix(in oklab, ${await color(id)} ${pct}%, transparent)`);
    for (const id of ["#a", "#fab"]) {
      expect(await layer(id)).toBe(transparent);
      await ui.hover(id);
      expect(await layer(id)).toBe(await tint(id, 8));
      await ui.pressing(id, async () => expect(await layer(id)).toBe(await tint(id, 10)));
      await away();
    }
  });

  it.each([
    ["neutra", "#a", ""],
    ["neutra", "#fab", ""],
    ["vibrant", "#a", "toolbar-vibrant"],
    ["vibrant", "#fab", "toolbar-vibrant"],
  ])("barra %s: foco por teclado em %s tem anel visivel sobre a barra", async (_, id, cls) => {
    await ui.mount(bar(item("a") + fab(), cls));
    await ui.focusKey(id);
    expect(await ui.css(id, "outlineStyle")).toBe("solid");
    expect(await ui.css(id, "outlineWidth")).toBe("2px");
    expect(await ui.css(id, "outlineColor")).toBe(cls ? await white() : await primary());
  });

  it.each([
    ["neutra", ""],
    ["vibrant", "toolbar-vibrant"],
  ])("barra %s: desabilitado fica apagado, not-allowed e sem camada", async (_, cls) => {
    await ui.mount(bar(item("a", "disabled") + item("b") + fab("disabled"), cls));
    expect(await color("#a")).not.toBe(await color("#b"));
    for (const id of ["#a", "#fab"]) {
      expect(await ui.css(id, "cursor")).toBe("not-allowed");
      await ui.page.hover(id, { force: true });
      expect(await layer(id)).toBe(transparent);
    }
    expect(await ui.css("#fab", "boxShadow")).toBe("none");
  });

  it.each([
    ["neutra", ""],
    ["vibrant", "toolbar-vibrant"],
  ])("barra %s: selecionado e desabilitado usa fundo apagado, com o icone ainda visivel", async (_, cls) => {
    await ui.mount(bar(item("a", 'disabled aria-pressed="true"'), cls));
    const fg = await ui.css("#t", "--toolbar-fg");
    expect(await bg("#a")).toBe(await ui.color(`color-mix(in oklab, ${fg} 12%, transparent)`));
    expect(await color("#a")).toBe(await ui.color(`color-mix(in oklab, ${fg} 38%, transparent)`));
  });

  it("--toolbar-accent troca o selecionado e o FAB", async () => {
    await ui.mount(bar(item("a", 'aria-pressed="true"') + fab(), "", "--toolbar-accent: rgb(0, 128, 0)"));
    expect(await color("#a")).toBe("rgb(0, 128, 0)");
    expect(await bg("#fab")).toBe("rgb(0, 128, 0)");
  });

  it("uma utility vence o componente (d-none)", async () => {
    await ui.mount(bar(item("a"), "d-none"));
    expect(await ui.css("#t", "display")).toBe("none");
  });

  it("escala com o rem (html 24px => barra de 96px, item de 72px, FAB de 84px)", async () => {
    await ui.mount(bar(item("a") + fab()), { fontSize: "24px" });
    expect((await ui.box("#t")).h).toBe(96);
    expect((await ui.box("#a")).w).toBe(72);
    expect((await ui.box("#fab")).w).toBe(84);
  });
});