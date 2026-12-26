import { describe, expect, it } from "vitest";
import { useBrowser } from "../support/browser";

const transparent = "rgba(0, 0, 0, 0)";
const R = (id = "r", extra = "", name = "x") => `<input class="radio" id="${id}" type="radio" name="${name}" aria-label="${id}" ${extra}>`;
const wrap = (inner: string) => `<div style="padding:40px">${inner}</div>`;
const field = (id: string, label: string, extra = "", name = "g") => `<label class="radio-field" id="f-${id}">${R(id, extra, name)}${label}</label>`;
const group = (inner: string) => `<fieldset class="radio-group" id="g"><legend id="lg">Entrega</legend>${inner}</fieldset>`;

describe("Componente Radio button", () => {
  const ui = useBrowser();
  const away = () => ui.page.mouse.move(1270, 790);
  const layer = (id: string) => ui.pseudo(id, "::after", "backgroundColor");
  const checkedId = () => ui.page.evaluate(() => (document.querySelector("input:checked") as HTMLElement | null)?.id ?? null);

  it("circulo de 20x20, borda de 2px, redondo e transparente", async () => {
    await ui.mount(wrap(R()));
    expect(await ui.box("#r")).toMatchObject({ w: 20, h: 20 });
    expect(await ui.css("#r", "borderTopWidth")).toBe("2px");
    expect(await ui.css("#r", "borderTopLeftRadius")).toBe("50%");
    expect(await ui.css("#r", "backgroundColor")).toBe(transparent);
  });

  it("desmarcado: ponto escondido e borda neutra", async () => {
    await ui.mount(wrap(R()));
    expect(await ui.pseudo("#r", "::before", "scale")).toBe("0");
    expect(await ui.css("#r", "borderTopColor")).not.toBe(await ui.color("var(--clr-primary)"));
  });

  it("marcado: borda na cor do tema e ponto de 10x10 (metade do circulo) visivel", async () => {
    await ui.mount(wrap(R("r", "checked")));
    expect(await ui.css("#r", "borderTopColor")).toBe(await ui.color("var(--clr-primary)"));
    expect(await ui.pseudo("#r", "::before", "scale")).toBe("1");
    expect(await ui.pseudo("#r", "::before", "width")).toBe("10px");
    expect(await ui.pseudo("#r", "::before", "height")).toBe("10px");
    expect(await ui.pseudo("#r", "::before", "borderTopLeftRadius")).toBe("50%");
    expect(await ui.pseudo("#r", "::before", "backgroundColor")).toBe(await ui.color("var(--clr-primary)"));
  });

  it("o ponto fica centralizado no circulo (pixel)", async () => {
    await ui.mount(wrap(R("r", "checked")));
    const b = await ui.box("#r");
    const centro = await ui.pixel(b.x + b.w / 2, b.y + b.h / 2);
    const canto = await ui.pixel(b.x + 5, b.y + 5);
    expect(centro[2]).toBeGreaterThan(centro[0]); // azul do tema
    expect(canto[0]).toBeGreaterThan(200); // fundo claro: nao e o ponto
  });

  it("clique marca; outro radio do mesmo grupo desmarca o anterior; grupos diferentes sao independentes", async () => {
    await ui.mount(wrap(R("a", "", "g1") + R("b", "", "g1") + R("c", "", "g2")));
    await ui.page.click("#a");
    await ui.page.click("#b");
    const r = await ui.page.evaluate(() => ["a", "b", "c"].map((i) => (document.getElementById(i) as HTMLInputElement).checked));
    expect(r).toEqual([false, true, false]);
    expect(await ui.pseudo("#a", "::before", "scale")).toBe("0");
    expect(await ui.pseudo("#b", "::before", "scale")).toBe("1");
    await ui.page.click("#c");
    expect(await ui.page.evaluate(() => (document.getElementById("b") as HTMLInputElement).checked)).toBe(true);
  });

  it("setas do teclado trocam a opcao dentro do grupo", async () => {
    await ui.mount(wrap(group(field("a", "A", "checked") + field("b", "B") + field("c", "C"))));
    await ui.page.focus("#a");
    await ui.page.keyboard.press("ArrowDown");
    expect(await checkedId()).toBe("b");
    await ui.page.keyboard.press("ArrowDown");
    expect(await checkedId()).toBe("c");
    await ui.page.keyboard.press("ArrowUp");
    expect(await checkedId()).toBe("b");
  });

  it("grupo: coluna sem borda nem padding; legenda de 14px peso 500", async () => {
    await ui.mount(wrap(group(field("a", "A") + field("b", "B"))));
    expect(await ui.css("#g", "flexDirection")).toBe("column");
    expect(await ui.css("#g", "borderTopWidth")).toBe("0px");
    expect(await ui.css("#g", "paddingLeft")).toBe("0px");
    expect(await ui.css("#lg", "fontSize")).toBe("14px");
    expect(await ui.css("#lg", "fontWeight")).toBe("500");
  });

  it("rotulo: area de toque de 48px, 12px de espaco, texto de 14px, e clicar no texto marca a opcao", async () => {
    await ui.mount(wrap(group(field("a", "Sedex") + field("b", "Normal"))));
    expect((await ui.box("#f-a")).h).toBe(48);
    expect(await ui.css("#f-a", "columnGap")).toBe("12px");
    expect(await ui.css("#f-a", "fontSize")).toBe("14px");
    const f = await ui.box("#f-b");
    await ui.page.mouse.click(f.r - 8, f.y + f.h / 2);
    expect(await checkedId()).toBe("b");
  });

  it("camada de estado: circulo de 40px, transparente em repouso e visivel no hover", async () => {
    await ui.mount(wrap(R()));
    await away();
    expect(await ui.pseudo("#r", "::after", "width")).toBe("40px");
    expect(await ui.pseudo("#r", "::after", "borderTopLeftRadius")).toBe("50%");
    expect(await layer("#r")).toBe(transparent);
    await ui.hover("#r");
    expect(await layer("#r")).not.toBe(transparent);
  });

  it("hover marcado usa a cor do tema; desmarcado usa a cor do texto", async () => {
    await ui.mount(wrap(R("a", "checked") + R("b")));
    await away();
    await ui.hover("#a");
    const marcado = await layer("#a");
    await away();
    await ui.hover("#b");
    expect(marcado).toBe(await ui.color("color-mix(in oklab, var(--clr-primary) 8%, transparent)"));
    expect(await layer("#b")).toBe(await ui.color("color-mix(in oklab, CanvasText 8%, transparent)"));
  });

  it("hover no texto do rotulo tambem acende a camada", async () => {
    await ui.mount(wrap(field("a", "Texto longo para passar o mouse")));
    await away();
    const f = await ui.box("#f-a");
    await ui.page.mouse.move(f.r - 8, f.y + f.h / 2);
    expect(await layer("#a")).not.toBe(transparent);
  });

  it("pressionado: camada mais forte", async () => {
    await ui.mount(wrap(R()));
    await away();
    expect(await ui.pressing("#r", () => layer("#r"))).not.toBe(transparent);
  });

  it("foco por teclado: anel de 2px na camada, sem contorno no circulo", async () => {
    await ui.mount(wrap(R()));
    await ui.focusKey("#r");
    expect(await ui.pseudo("#r", "::after", "outlineStyle")).toBe("solid");
    expect(await ui.pseudo("#r", "::after", "outlineWidth")).toBe("2px");
    expect(await ui.css("#r", "outlineStyle")).toBe("none");
  });

  it("erro: classe radio-error e aria-invalid usam a cor danger (borda e ponto)", async () => {
    const danger = await ui.color("var(--clr-danger)");
    await ui.mount(wrap(R("r", "").replace('class="radio"', 'class="radio radio-error"')));
    expect(await ui.css("#r", "borderTopColor")).toBe(danger);
    await ui.mount(wrap(R("r", 'aria-invalid="true" checked')));
    expect(await ui.css("#r", "borderTopColor")).toBe(danger);
    expect(await ui.pseudo("#r", "::before", "backgroundColor")).toBe(danger);
  });

  it("desabilitado: nao muda ao clicar, cursor not-allowed, sem camada de hover e borda apagada", async () => {
    await ui.mount(wrap(R("a", "disabled") + R("n")));
    expect(await ui.css("#a", "cursor")).toBe("not-allowed");
    await ui.page.click("#a", { force: true });
    expect(await ui.page.evaluate(() => (document.getElementById("a") as HTMLInputElement).checked)).toBe(false);
    await ui.page.hover("#a", { force: true });
    expect(await layer("#a")).toBe(transparent);
    expect(await ui.css("#a", "borderTopColor")).toBe(await ui.color("color-mix(in oklab, CanvasText 38%, transparent)"));
  });

  it("desabilitado e marcado: borda e ponto cinza, nao na cor do tema", async () => {
    await ui.mount(wrap(R("a", "disabled checked")));
    const cinza = await ui.color("color-mix(in oklab, CanvasText 38%, transparent)");
    expect(await ui.css("#a", "borderTopColor")).toBe(cinza);
    expect(await ui.pseudo("#a", "::before", "backgroundColor")).toBe(cinza);
  });

  it("rotulo desabilitado fica apagado com cursor not-allowed", async () => {
    await ui.mount(wrap(field("a", "Off", "disabled") + field("b", "On")));
    expect(await ui.css("#f-a", "cursor")).toBe("not-allowed");
    expect(await ui.css("#f-a", "color")).not.toBe(await ui.css("#f-b", "color"));
  });

  it("variaveis --radio-accent e --radio-size (o ponto acompanha o tamanho)", async () => {
    await ui.mount(wrap(R("r", 'checked style="--radio-accent: rgb(255, 0, 0); --radio-size: 1.5rem"')));
    expect(await ui.box("#r")).toMatchObject({ w: 24, h: 24 });
    expect(await ui.pseudo("#r", "::before", "width")).toBe("12px");
    expect(await ui.css("#r", "borderTopColor")).toBe("rgb(255, 0, 0)");
  });

  it("a camada de estado fica centralizada no circulo, em LTR e em RTL (pixels dos dois lados, fora do circulo)", async () => {
    for (const dir of ["ltr", "rtl"] as const) {
      await ui.mount(wrap(R()), { dir });
      expect(await ui.pseudo("#r", "::after", "translate")).toBe(dir === "rtl" ? "50% -50%" : "-50% -50%");
      await ui.hover("#r");
      const b = await ui.box("#r");
      const y = b.y + b.h / 2;
      const esq = await ui.pixel(b.x - 6, y);
      const dir_ = await ui.pixel(b.r + 6, y);
      const longe = await ui.pixel(b.x - 20, y);
      expect(esq[0]).toBeLessThan(longe[0]); // 6px fora do circulo: dentro da camada de 40px (tingido)
      expect(dir_[0]).toBeLessThan(longe[0]);
      expect(Math.abs(esq[0] - dir_[0])).toBeLessThanOrEqual(2); // simetrico
    }
  });

  it("escala com o rem (html 24px => circulo de 30px, ponto de 15px, rotulo de 72px)", async () => {
    await ui.mount(wrap(field("a", "A", "checked")), { fontSize: "24px" });
    expect(await ui.box("#a")).toMatchObject({ w: 30, h: 30 });
    expect(await ui.pseudo("#a", "::before", "width")).toBe("15px");
    expect((await ui.box("#f-a")).h).toBe(72);
  });
});