import { describe, expect, it } from "vitest";
import { useBrowser } from "../support/browser";

const transparent = "rgba(0, 0, 0, 0)";
const h = (cls = "", style = "") => `
  <div id="w" style="width:300px">
    <p>acima</p>
    <hr class="divider ${cls}" id="d" style="${style}">
    <p>abaixo</p>
  </div>
`;
const v = (cls = "", style = "") =>`
  <div id="w" style="display:flex;height:100px;width:300px;align-items:center">
    <span>a</span>
    <div class="divider divider-vertical ${cls}" id="d" role="separator" aria-orientation="vertical" style="${style}">
    </div>
    <span>b</span>
  </div>`;

describe("Componente Divider", () => {
  const ui = useBrowser();

  it("horizontal: linha de 1px de ponta a ponta, sem as margens e bordas padrao do <hr>", async () => {
    await ui.mount(h());
    expect(await ui.box("#d")).toMatchObject({ x: 0, w: 300, h: 1 });
    expect(await ui.css("#d", "borderTopWidth")).toBe("1px");
    expect(await ui.css("#d", "borderTopStyle")).toBe("solid");
    expect(await ui.css("#d", "borderBottomWidth")).toBe("0px");
    expect(await ui.css("#d", "marginTop")).toBe("0px");
    expect(await ui.css("#d", "marginBottom")).toBe("0px");
  });

  it("cor: 20% do texto; a linha e uma borda (nao um fundo), para aparecer em alto contraste", async () => {
    await ui.mount(h());
    expect(await ui.css("#d", "borderTopColor")).toBe(await ui.color("color-mix(in oklab, CanvasText 20%, transparent)"));
    expect(await ui.css("#d", "backgroundColor")).toBe(transparent);
  });

  it("funciona tambem em <div role=separator>", async () => {
    await ui.mount('<div style="width:300px"><div class="divider" id="d" role="separator"></div></div>');
    expect(await ui.box("#d")).toMatchObject({ w: 300, h: 1 });
  });

  it("divider-inset: recuo de 16px so no inicio", async () => {
    await ui.mount(h("divider-inset"));
    expect(await ui.box("#d")).toMatchObject({ x: 16, w: 284 });
  });

  it("divider-inset-middle: recuo de 16px nos dois lados", async () => {
    await ui.mount(h("divider-inset-middle"));
    expect(await ui.box("#d")).toMatchObject({ x: 16, w: 268 });
  });

  it("RTL: o recuo do inicio vai para a direita", async () => {
    await ui.mount(h("divider-inset"), { dir: "rtl" });
    const w = await ui.box("#w");
    const d = await ui.box("#d");
    expect(d.w).toBe(284);
    expect(d.x).toBe(w.x); // encosta na esquerda do container
    expect(d.r).toBe(w.r - 16); // recuo de 16px no lado direito (inicio em RTL)
  });

  it("vertical: 1px de largura, estica ate a altura do container flex", async () => {
    await ui.mount(v());
    expect(await ui.box("#d")).toMatchObject({ w: 1, h: 100 });
    expect(await ui.css("#d", "borderLeftWidth")).toBe("1px");
    expect(await ui.css("#d", "borderTopWidth")).toBe("0px");
  });

  it("vertical com divider-inset: recuo de 16px so em cima", async () => {
    await ui.mount(v("divider-inset"));
    const w = await ui.box("#w");
    const d = await ui.box("#d");
    expect(d.y - w.y).toBe(16);
    expect(d.h).toBe(84);
  });

  it("vertical com divider-inset-middle: 16px em cima e embaixo", async () => {
    await ui.mount(v("divider-inset-middle"));
    const w = await ui.box("#w");
    const d = await ui.box("#d");
    expect(d.y - w.y).toBe(16);
    expect(d.h).toBe(68);
    expect(await ui.css("#d", "marginLeft")).toBe("0px");
  });

  it("variaveis --divider-color, --divider-thickness e --divider-inset", async () => {
    await ui.mount(h("divider-inset-middle", "--divider-color: rgb(255, 0, 0); --divider-thickness: .125rem; --divider-inset: 1.5rem"));
    expect(await ui.css("#d", "borderTopColor")).toBe("rgb(255, 0, 0)");
    expect(await ui.css("#d", "borderTopWidth")).toBe("2px");
    expect(await ui.box("#d")).toMatchObject({ x: 24, w: 252 });
  });

  it("variaveis tambem valem na vertical", async () => {
    await ui.mount(v("", "--divider-color: rgb(0, 128, 0); --divider-thickness: .25rem"));
    expect(await ui.css("#d", "borderLeftColor")).toBe("rgb(0, 128, 0)");
    expect((await ui.box("#d")).w).toBe(4);
  });

  it("nao some quando o texto vizinho e longo (flex: none)", async () => {
    await ui.mount(
      '<div style="display:flex;width:200px"><span style="white-space:nowrap">texto muito muito muito longo mesmo</span><div class="divider divider-vertical" id="d"></div></div>',
    );
    expect((await ui.box("#d")).w).toBe(1);
  });

  it("utilitario d-none vence o componente", async () => {
    await ui.mount(h("d-none"));
    expect(await ui.css("#d", "display")).toBe("none");
  });

  it("escala com o rem (html 32px => linha de 2px e recuo de 32px)", async () => {
    await ui.mount(h("divider-inset"), { fontSize: "32px" });
    expect(await ui.css("#d", "borderTopWidth")).toBe("2px");
    expect((await ui.box("#d")).x).toBe(32);
  });
});