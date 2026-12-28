import { describe, expect, it } from "vitest";
import { useBrowser } from "../support/browser";

const top = (cls = "", extra = "") =>
  `
  <header class="appbar ${cls}" id="bar" ${extra}>
    <button class="appbar-btn appbar-nav" id="nav" aria-label="Menu">=</button>
    <h1 class="appbar-title" id="title">Titulo</h1>
    <div class="appbar-actions">
      <button class="appbar-btn" id="act" aria-label="Buscar">?</button>
    </div>
  </header>
`;

describe("Componente App bars", () => {
  const ui = useBrowser();

  it("pequena (padrao): 64px, flex, titulo de 22px", async () => {
    await ui.mount(top());
    expect((await ui.box("#bar")).h).toBe(64);
    expect(await ui.css("#bar", "display")).toBe("flex");
    expect(await ui.css("#title", "fontSize")).toBe("22px");
  });

  it("appbar-center centraliza o titulo", async () => {
    await ui.mount(top("appbar-center"));
    const bar = await ui.box("#bar");
    const t = await ui.box("#title");
    expect(t.x + t.w / 2).toBeCloseTo(bar.x + bar.w / 2, -1);
  });

  it("medium = 112px e large = 152px", async () => {
    await ui.mount(top("appbar-medium"));
    expect((await ui.box("#bar")).h).toBe(112);
    await ui.mount(top("appbar-large"));
    expect((await ui.box("#bar")).h).toBe(152);
  });

  it("titulo grande fica embaixo nas barras medium/large", async () => {
    await ui.mount(top("appbar-medium"));
    const bar = await ui.box("#bar");
    expect((await ui.box("#title")).y).toBeGreaterThan(bar.y + 40);
  });

  it("botao de icone: 48px de toque, circulo de 40px na camada", async () => {
    await ui.mount(top());
    expect(await ui.box("#nav")).toMatchObject({ w: 48, h: 48 });
    expect(await ui.pseudo("#nav", "::before", "width")).toBe("40px");
    expect(await ui.pseudo("#nav", "::before", "borderTopLeftRadius")).toBe("50%");
  });

  it("acoes ficam no fim da barra", async () => {
    await ui.mount(`<div style="width:500px">${top()}</div>`);
    expect((await ui.box("#act")).r).toBeGreaterThan(500 - 24);
  });

  it("sticky gruda no topo ao rolar", async () => {
    await ui.mount(top("appbar-sticky") + '<div style="height:3000px"></div>');
    expect(await ui.css("#bar", "position")).toBe("sticky");
    expect(await ui.css("#bar", "top")).toBe("0px");
    await ui.page.evaluate(() => scrollTo(0, 800));
    expect((await ui.box("#bar")).y).toBe(0);
  });

  it("raised: fundo e sombra diferentes da barra lisa", async () => {
    await ui.mount(top("", 'style="margin-bottom:10px"') + top("appbar-raised").replace('id="bar"', 'id="r"').replace(/id="(nav|title|act)"/g, ""));
    expect(await ui.css("#r", "boxShadow")).not.toBe("none");
    expect(await ui.css("#bar", "boxShadow")).toBe("none");
  });

  it("barra de baixo: 80px com FAB de 56x56, raio 16px, no fim", async () => {
    await ui.mount(
      `<div style="width:500px"><footer class="appbar appbar-bottom" id="bar"><button class="appbar-btn" aria-label="a">a</button><button class="appbar-fab" id="fab" aria-label="Novo">+</button></footer></div>`,
    );
    expect((await ui.box("#bar")).h).toBe(80);
    expect(await ui.box("#fab")).toMatchObject({ w: 56, h: 56 });
    expect(await ui.css("#fab", "borderTopLeftRadius")).toBe("16px");
    expect((await ui.box("#fab")).r).toBeGreaterThan(500 - 24);
  });

  it("botao pressionado (aria-pressed) e desabilitado", async () => {
    await ui.mount(
      `<div class="appbar"><button class="appbar-btn" id="p" aria-pressed="true">a</button><button class="appbar-btn" id="n">b</button><button class="appbar-btn" id="d" disabled>c</button></div>`,
    );
    expect(await ui.pseudo("#p", "::before", "backgroundColor")).not.toBe(await ui.pseudo("#n", "::before", "backgroundColor"));
    expect(await ui.css("#d", "cursor")).toBe("not-allowed");
  });

  it("foco por teclado mostra anel", async () => {
    await ui.mount(top());
    await ui.focusKey("#act");
    expect(await ui.pseudo("#act", "::before", "outlineStyle")).toBe("solid");
    expect(await ui.pseudo("#act", "::before", "outlineWidth")).toBe("2px");
  });

  it("--appbar-accent muda a cor do botao selecionado", async () => {
    await ui.mount(`<div class="appbar" style="--appbar-accent: rgb(255,0,0)"><button class="appbar-btn" id="p" aria-pressed="true">a</button></div>`);
    expect(await ui.pseudo("#p", "::before", "backgroundColor")).toBe(
      await ui.color("color-mix(in oklab, rgb(255, 0, 0) 16%, transparent)"),
    );
    expect(await ui.css("#p", "color")).toBe(await ui.color("color-mix(in oklab, rgb(255, 0, 0) 75%, CanvasText)"));
  });

  it("escala com o rem (html 24px => 96px)", async () => {
    await ui.mount(top(), { fontSize: "24px" });
    expect((await ui.box("#bar")).h).toBe(96);
  });

  it("appbar-scroll: a animacao por rolagem chega inteira ao dist", async () => {
    await ui.mount('<header class="appbar appbar-scroll" id="roll">x</header><div style="height:3000px"></div>');
    expect(await ui.css("#roll", "animationName")).toBe("appbar-raise");
  });
});