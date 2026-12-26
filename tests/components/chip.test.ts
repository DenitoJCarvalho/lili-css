import { describe, expect, it } from "vitest";
import { useBrowser } from "../support/browser";

const transparent = "rgba(0, 0, 0, 0)";
const btn = (cls = "chip-assist", extra = "") => `
  <button class="chip ${cls}" id="c" type="button" ${extra}>
    Agendar
  </button>`
;

describe("Componente Chip", () => {
  const ui = useBrowser();
  const accent16 = () => ui.color("color-mix(in oklab, var(--clr-primary) 16%, transparent)");

  it("base: 32px de altura, raio de 8px, borda de 1px e fonte de 14px", async () => {
    await ui.mount(btn());
    expect((await ui.box("#c")).h).toBe(32);
    expect(await ui.css("#c", "borderTopLeftRadius")).toBe("8px");
    expect(await ui.css("#c", "borderTopWidth")).toBe("1px");
    expect(await ui.css("#c", "fontSize")).toBe("14px");
    expect(await ui.css("#c", "paddingLeft")).toBe("16px");
    expect(await ui.css("#c", "backgroundColor")).toBe(transparent);
  });

  it("os quatro tipos usam o mesmo visual base", async () => {
    await ui.mount(
      ["chip-assist", "chip-filter", "chip-input", "chip-suggestion"].map((c, i) => `<button class="chip ${c}" id="c${i}" type="button">x</button>`).join(""),
    );
    for (let i = 0; i < 4; i++) {
      expect((await ui.box(`#c${i}`)).h).toBe(32);
      expect(await ui.css(`#c${i}`, "borderTopLeftRadius")).toBe("8px");
    }
  });

  it("chip-group: linha com quebra e 8px de espaco", async () => {
    await ui.mount(`<div class="chip-group" id="g" style="width:150px">${btn().replace('id="c"', 'id="a"')}${btn().replace('id="c"', 'id="b"')}</div>`);
    expect(await ui.css("#g", "flexWrap")).toBe("wrap");
    expect(await ui.css("#g", "columnGap")).toBe("8px");
    expect((await ui.box("#b")).y).toBeGreaterThan((await ui.box("#a")).y);
  });

  it("icone de 18px encostado na borda", async () => {
    await ui.mount('<button class="chip chip-assist" id="c"><svg class="chip-icon" id="i" viewBox="0 0 24 24"><path d="M0 0h24v24H0z"/></svg>Agendar</button>');
    expect(await ui.box("#i")).toMatchObject({ w: 18, h: 18 });
    expect(await ui.css("#i", "marginLeft")).toBe("-8px");
  });

  it("elevated: sombra e sem borda visivel", async () => {
    await ui.mount(btn("chip-assist chip-elevated"));
    expect(await ui.css("#c", "boxShadow")).not.toBe("none");
    expect(await ui.css("#c", "borderTopColor")).toBe(transparent);
  });

  it("filtro desmarcado: sem fundo e sem visto", async () => {
    await ui.mount(btn("chip-filter", 'aria-pressed="false"'));
    expect(await ui.css("#c", "backgroundColor")).toBe(transparent);
    expect(await ui.pseudo("#c", "::before", "content")).toBe("none");
  });

  it("filtro marcado (aria-pressed, aria-selected, aria-checked): fundo 16% do tema, sem borda e visto", async () => {
    for (const attr of ['aria-pressed="true"', 'aria-selected="true"', 'aria-checked="true"']) {
      await ui.mount(btn("chip-filter", attr));
      expect(await ui.css("#c", "backgroundColor")).toBe(await accent16());
      expect(await ui.css("#c", "borderTopColor")).toBe(transparent);
      expect(await ui.pseudo("#c", "::before", "width")).toBe("18px");
      expect(await ui.pseudo("#c", "::before", "clipPath")).toContain("polygon");
    }
  });

  it("filtro sem JS: checkbox dentro do label marca o chip ao clicar", async () => {
    await ui.mount('<label class="chip chip-filter" id="c"><input type="checkbox" id="i"> Com anexo</label>');
    expect(await ui.css("#c", "backgroundColor")).toBe(transparent);
    await ui.page.click("#c");
    expect(await ui.css("#c", "backgroundColor")).toBe(await accent16());
    expect(await ui.pseudo("#c", "::before", "clipPath")).toContain("polygon");
    await ui.page.click("#c");
    expect(await ui.css("#c", "backgroundColor")).toBe(transparent);
  });

  it("selecionado: texto na cor do tema misturada com o texto", async () => {
    await ui.mount(btn("chip-filter", 'aria-pressed="true"') + btn("chip-filter").replace('id="c"', 'id="n"'));
    expect(await ui.css("#c", "color")).not.toBe(await ui.css("#n", "color"));
  });

  it("chip-input: botao de remover 18x18, redondo, que recebe o clique", async () => {
    await ui.mount(
      '<span class="chip chip-input" id="c"><span class="chip-label">maria@exemplo.com</span><button class="chip-remove" id="r" type="button" aria-label="Remover"><svg viewBox="0 0 24 24"><path d="M0 0h24v24H0z"/></svg></button></span>',
    );
    expect(await ui.box("#r")).toMatchObject({ w: 18, h: 18 });
    expect(await ui.css("#r", "borderTopLeftRadius")).toBe("50%");
    expect(await ui.css("#r", "cursor")).toBe("pointer");
    await ui.hover("#r");
    expect(await ui.css("#r", "backgroundColor")).not.toBe(transparent);
  });

  it("chip nao interativo (span): cursor padrao e sem camada de hover", async () => {
    await ui.mount('<span class="chip chip-input" id="c">x</span>');
    expect(await ui.css("#c", "cursor")).not.toBe("pointer");
    expect(await ui.pseudo("#c", "::after", "content")).toBe("none");
  });

  it("botao: cursor pointer e camada de hover/pressionado", async () => {
    await ui.mount(btn());
    expect(await ui.css("#c", "cursor")).toBe("pointer");
    expect(await ui.pseudo("#c", "::after", "backgroundColor")).toBe(transparent);
    await ui.hover("#c");
    expect(await ui.pseudo("#c", "::after", "backgroundColor")).not.toBe(transparent);
    await ui.page.mouse.move(0, 0);
    const p = await ui.pressing("#c", () => ui.pseudo("#c", "::after", "backgroundColor"));
    expect(p).not.toBe(transparent);
  });

  it("foco por teclado: anel de 2px na cor do tema (botao e checkbox escondido)", async () => {
    await ui.mount(btn());
    await ui.focusKey("#c");
    expect(await ui.css("#c", "outlineStyle")).toBe("solid");
    expect(await ui.css("#c", "outlineWidth")).toBe("2px");
    expect(await ui.css("#c", "outlineColor")).toBe(await ui.color("var(--clr-primary)"));
    await ui.mount('<label class="chip chip-filter" id="c"><input type="checkbox" id="i"> Filtro</label>');
    await ui.focusKey("#i");
    expect(await ui.css("#c", "outlineStyle")).toBe("solid");
  });

  it("o input escondido cobre o chip inteiro e fica invisivel", async () => {
    await ui.mount('<label class="chip chip-filter" id="c"><input type="checkbox" id="i"> Filtro</label>');
    expect(await ui.css("#i", "opacity")).toBe("0");
    const c = await ui.box("#c");
    const i = await ui.box("#i");
    // cobre a area interna (o chip tem 1px de borda de cada lado)
    expect(i.w).toBeCloseTo(c.w - 2, 0);
    expect(i.h).toBeCloseTo(c.h - 2, 0);
  });

  it("desabilitado (disabled, aria-disabled, checkbox disabled): cursor not-allowed e texto apagado", async () => {
    const normal = (await ui.mount(btn()), await ui.css("#c", "color"));
    for (const html of [
      btn("chip-assist", "disabled"),
      btn("chip-assist", 'aria-disabled="true"'),
      '<label class="chip chip-filter" id="c"><input type="checkbox" disabled> Filtro</label>',
    ]) {
      await ui.mount(html);
      expect(await ui.css("#c", "cursor")).toBe("not-allowed");
      expect(await ui.css("#c", "color")).not.toBe(normal);
      await ui.page.hover("#c", { force: true });
      expect(await ui.pseudo("#c", "::after", "backgroundColor")).toBe(transparent);
    }
  });

  it("desabilitado e selecionado: fundo cinza em vez da cor do tema", async () => {
    await ui.mount(btn("chip-filter", 'aria-pressed="true" disabled'));
    expect(await ui.css("#c", "backgroundColor")).not.toBe(await accent16());
    expect(await ui.css("#c", "backgroundColor")).not.toBe(transparent);
  });

  it("--chip-accent troca a cor do chip selecionado e do anel", async () => {
    await ui.mount(btn("chip-filter", 'aria-pressed="true" style="--chip-accent: rgb(255, 0, 0)"'));
    expect(await ui.css("#c", "backgroundColor")).toBe(await ui.color("color-mix(in oklab, rgb(255, 0, 0) 16%, transparent)"));
  });

  it("utilitario rd-lg vence o raio do componente", async () => {
    await ui.mount(btn("chip-assist rd-lg"));
    expect(await ui.css("#c", "borderTopLeftRadius")).not.toBe("8px");
  });

  it("escala com o rem (html 24px => altura 48px, raio 12px)", async () => {
    await ui.mount(btn(), { fontSize: "24px" });
    expect((await ui.box("#c")).h).toBe(48);
    expect(await ui.css("#c", "borderTopLeftRadius")).toBe("12px");
    expect(await ui.css("#c", "fontSize")).toBe("21px");
  });
});