import { describe, expect, it } from "vitest";
import { useBrowser } from "../support/browser";

describe("Componente Button", () => {
  const ui = useBrowser();

  it("btn-filled: 40px de altura, pilula, fundo primary e texto branco", async () => {
    await ui.mount('<button class="btn-filled">Salvar</button>');
    expect((await ui.box("button")).h).toBe(40);
    expect(await ui.css("button", "borderTopLeftRadius")).toBe("9999px");
    expect(await ui.css("button", "backgroundColor")).toBe(await ui.color("var(--clr-primary)"));
    expect(await ui.css("button", "color")).toBe(await ui.color("oklch(100% 0 0)"));
    expect(await ui.css("button", "cursor")).toBe("pointer");
  });

  it("a classe btn sozinha e igual ao btn-filled", async () => {
    await ui.mount('<button class="btn">x</button><button class="btn-filled" id="f">x</button>');
    expect(await ui.css(".btn", "backgroundColor")).toBe(await ui.css("#f", "backgroundColor"));
  });

  it.each([
    ["btn-sm", 32],
    ["btn-md", 40],
    ["btn-lg", 56],
  ])("tamanho %s tem %ipx de altura", async (cls, h) => {
    await ui.mount(`<button class="btn-filled ${cls}">x</button>`);
    expect((await ui.box("button")).h).toBe(h);
  });

  it("btn-square: cantos de 12px em vez de pilula", async () => {
    await ui.mount('<button class="btn-filled btn-square">x</button>');
    expect(await ui.css("button", "borderTopLeftRadius")).toBe("12px");
  });

  it("btn-tonal: texto na cor do tema e fundo suave (16%)", async () => {
    await ui.mount('<button class="btn-tonal">x</button>');
    expect(await ui.css("button", "color")).toBe(await ui.color("var(--clr-primary)"));
    expect(await ui.css("button", "backgroundColor")).toBe(
      await ui.color("color-mix(in oklab, var(--clr-primary) 16%, transparent)"),
    );
  });

  it("btn-elevated tem sombra; btn-outlined tem contorno de 1px e fundo transparente; btn-text nao tem fundo", async () => {
    await ui.mount('<button class="btn-elevated" id="e">x</button><button class="btn-outlined" id="o">x</button><button class="btn-text" id="t">x</button>');
    expect(await ui.css("#e", "boxShadow")).not.toBe("none");
    expect(await ui.css("#o", "borderTopWidth")).toBe("1px");
    expect(await ui.css("#o", "backgroundColor")).toBe("rgba(0, 0, 0, 0)");
    expect(await ui.css("#t", "backgroundColor")).toBe("rgba(0, 0, 0, 0)");
  });

  it.each([
    ["btn-secondary", "--clr-secondary"],
    ["btn-success", "--clr-success"],
    ["btn-danger", "--clr-danger"],
    ["btn-warning", "--clr-warning"],
    ["btn-info", "--clr-info"],
  ])("cor %s troca o fundo do btn-filled para %s", async (cls, token) => {
    await ui.mount(`<button class="btn-filled ${cls}">x</button>`);
    expect(await ui.css("button", "backgroundColor")).toBe(await ui.color(`var(${token})`));
  });

  it("desabilitado (:disabled e aria-disabled): cursor not-allowed e fundo apagado", async () => {
    await ui.mount('<button class="btn-filled" id="a" disabled>x</button><a class="btn-filled" id="b" aria-disabled="true">x</a>');
    for (const sel of ["#a", "#b"]) {
      expect(await ui.css(sel, "cursor")).toBe("not-allowed");
      expect(await ui.css(sel, "backgroundColor")).not.toBe(await ui.color("var(--clr-primary)"));
    }
  });

  it("hover liga a camada de estado; pressionado liga uma camada maior", async () => {
    await ui.mount('<button class="btn-filled">x</button>');
    expect(Number(await ui.css("button", "--btn-layer"))).toBe(0);
    await ui.hover("button");
    const hover = Number(await ui.css("button", "--btn-layer"));
    expect(hover).toBeGreaterThan(0);
    const pressed = await ui.pressing("button", async () => Number(await ui.css("button", "--btn-layer")));
    expect(pressed).toBeGreaterThan(hover);
  });

  it("foco por teclado mostra o anel de foco", async () => {
    await ui.mount('<button class="btn-filled">x</button>');
    await ui.focusKey("button");
    expect(await ui.css("button", "outlineStyle")).toBe("solid");
    expect(await ui.css("button", "outlineWidth")).not.toBe("0px");
  });

  it("utilitario vence o componente: rd-lg muda o raio", async () => {
    await ui.mount('<button class="btn-filled rd-lg">x</button>');
    expect(await ui.css("button", "borderTopLeftRadius")).toBe("16px");
  });

  it("escala com o rem (html 24px => botao de 60px)", async () => {
    await ui.mount('<button class="btn-filled">x</button>', { fontSize: "24px" });
    expect((await ui.box("button")).h).toBe(60);
  });
});