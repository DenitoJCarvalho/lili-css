import { describe, expect, it } from "vitest";
import { useBrowser } from "../support/browser";

const transparent = "rgba(0, 0, 0, 0)";
const dow = "DSTQQSS".split("").map((d, i) => `<span class="dp-dow" id="w${i}">${d}</span>`).join("");
const day = (n: number, extra = "", cls = "") => `<button class="dp-day ${cls}" id="d${n}" type="button" ${extra}>${n}</button>`;
const week = [1, 2, 3, 4, 5, 6, 7].map((n) => day(n)).join("");
const cal = (days: string, cls = "", style = "") =>`
  <div class="dp ${cls}" id="dp" style="${style}">
    <div class="dp-head" id="head">
      <span class="dp-supporting">Selecione a data</span><span class="dp-headline" id="hl">Dom, 29 nov</span>
    </div>
    <div class="dp-nav">
      <button class="dp-month" id="mo" type="button">novembro 2026</button>
      <button class="dp-step" id="st" type="button" aria-label="Mes anterior">&lsaquo;</button>
      <button class="dp-step" id="st2" type="button" aria-label="Proximo mes">&rsaquo;</button>
    </div>
    <div class="dp-grid" id="grid" role="grid">${dow}${days}</div>
    <div class="dp-actions" id="act">
      <button class="btn-text" id="ok">OK</button>
    </div>
  </div>`
;

describe("Componente Date picker", () => {
  const ui = useBrowser();
  const bg = (id: string) => ui.pseudo(id, "::before", "backgroundColor");

  it("calendario: 360px de largura, raio de 28px e 12px de padding", async () => {
    await ui.mount(cal(week));
    expect((await ui.box("#dp")).w).toBe(360);
    expect(await ui.css("#dp", "borderTopLeftRadius")).toBe("28px");
    expect(await ui.css("#dp", "paddingTop")).toBe("12px");
  });

  it("grade de 7 colunas de 48px; dia de 48x40; dias da semana de 40px de altura", async () => {
    await ui.mount(cal(week));
    expect(await ui.css("#grid", "display")).toBe("grid");
    expect((await ui.css("#grid", "gridTemplateColumns")).split(" ")).toEqual(Array(7).fill("48px"));
    expect(await ui.box("#d1")).toMatchObject({ w: 48, h: 40 });
    expect((await ui.box("#w0")).h).toBe(40);
  });

  it("dias ficam em ordem, uma semana por linha", async () => {
    await ui.mount(cal(week + day(8)));
    expect((await ui.box("#d2")).x).toBeGreaterThan((await ui.box("#d1")).x);
    expect((await ui.box("#d8")).y).toBeGreaterThan((await ui.box("#d1")).y);
    expect((await ui.box("#d8")).x).toBeCloseTo((await ui.box("#d1")).x, 0);
  });

  it("cabecalho: titulo de 28px; passo de mes 40x40; mes ocupa o espaco e empurra os passos", async () => {
    await ui.mount(cal(week));
    expect(await ui.css("#hl", "fontSize")).toBe("28px");
    expect(await ui.box("#st")).toMatchObject({ w: 40, h: 40 });
    expect((await ui.box("#mo")).h).toBe(40);
    expect((await ui.box("#st")).x).toBeGreaterThan((await ui.box("#mo")).r);
  });

  it("acoes alinhadas ao fim", async () => {
    await ui.mount(cal(week));
    expect(await ui.css("#act", "justifyContent")).toMatch(/end/);
    expect((await ui.box("#ok")).r).toBeLessThanOrEqual((await ui.box("#dp")).r);
  });

  it("dia selecionado: circulo de 40px na cor do tema e numero branco; os outros sem fundo", async () => {
    await ui.mount(cal(day(1, 'aria-selected="true"') + day(2)));
    expect(await ui.pseudo("#d1", "::before", "width")).toBe("40px");
    expect(await ui.pseudo("#d1", "::before", "borderTopLeftRadius")).toBe("50%");
    expect(await bg("#d1")).toBe(await ui.color("var(--clr-primary)"));
    expect(await ui.css("#d1", "color")).toBe(await ui.color("oklch(100% 0 0)"));
    expect(await bg("#d2")).toBe(transparent);
  });

  it("hoje: contorno de 1px, sem preenchimento e numero na cor do tema", async () => {
    await ui.mount(cal(day(1, 'aria-current="date"') + day(2)));
    expect(await ui.pseudo("#d1", "::before", "borderTopWidth")).toBe("1px");
    expect(await ui.pseudo("#d1", "::before", "borderTopColor")).not.toBe(transparent);
    expect(await bg("#d1")).toBe(transparent);
    expect(await ui.css("#d1", "color")).toBe(await ui.color("var(--clr-primary)"));
    expect(await ui.pseudo("#d2", "::before", "borderTopColor")).toBe(transparent);
  });

  it("hoje e selecionado: preenchido, sem contorno", async () => {
    await ui.mount(cal(day(1, 'aria-current="date" aria-selected="true"')));
    expect(await bg("#d1")).toBe(await ui.color("var(--clr-primary)"));
    expect(await ui.pseudo("#d1", "::before", "borderTopColor")).toBe(transparent);
  });

  it("dia de outro mes (dp-out) e desabilitado ficam apagados; desabilitado tem cursor not-allowed", async () => {
    await ui.mount(cal(day(1) + day(2, "", "dp-out") + day(3, "disabled") + day(4, 'aria-disabled="true"')));
    const normal = await ui.css("#d1", "color");
    for (const id of ["#d2", "#d3", "#d4"]) expect(await ui.css(id, "color")).not.toBe(normal);
    expect(await ui.css("#d3", "cursor")).toBe("not-allowed");
    expect(await ui.css("#d4", "cursor")).toBe("not-allowed");
    await ui.page.hover("#d3", { force: true });
    expect(await bg("#d3")).toBe(transparent);
  });

  it("intervalo: inicio e fim com circulo, dias do meio com faixa, fora do intervalo sem nada", async () => {
    await ui.mount(
      cal(day(1, 'aria-selected="true"', "dp-start") + day(2, "", "dp-in-range") + day(3, 'aria-selected="true"', "dp-end") + day(4)),
    );
    const band = await ui.color("color-mix(in oklab, var(--clr-primary) 16%, transparent)");
    expect(await ui.css("#d2", "backgroundColor")).toBe(band);
    expect(await ui.css("#d4", "backgroundColor")).toBe(transparent);
    expect(await bg("#d1")).toBe(await ui.color("var(--clr-primary)"));
    expect(await bg("#d3")).toBe(await ui.color("var(--clr-primary)"));
    expect(await ui.css("#d1", "backgroundImage")).toContain("linear-gradient");
    expect(await ui.css("#d3", "backgroundImage")).toContain("linear-gradient");
  });

  it("intervalo em RTL: a faixa do inicio vai para o lado esquerdo", async () => {
    await ui.mount(cal(day(1, "", "dp-start") + day(2, "", "dp-in-range")), { dir: "rtl" });
    expect(await ui.css("#d1", "backgroundImage")).toContain("to left");
    await ui.mount(cal(day(1, "", "dp-start") + day(2, "", "dp-in-range")));
    expect(await ui.css("#d1", "backgroundImage")).toContain("to right");
  });

  it("hover no dia acende o circulo central; o dia selecionado continua na cor do tema", async () => {
    await ui.mount(cal(day(1) + day(2, 'aria-selected="true"')));
    await ui.hover("#d1");
    expect(await bg("#d1")).not.toBe(transparent);
    await ui.hover("#d2");
    expect(await bg("#d2")).toBe(await ui.color("var(--clr-primary)"));
    expect(await ui.pseudo("#d2", "::before", "backgroundImage")).toContain("linear-gradient");
  });

  it("foco por teclado: anel de 2px no circulo", async () => {
    await ui.mount(cal(day(1)));
    await ui.focusKey("#d1");
    expect(await ui.pseudo("#d1", "::before", "outlineStyle")).toBe("solid");
    expect(await ui.pseudo("#d1", "::before", "outlineWidth")).toBe("2px");
    expect(await ui.css("#d1", "outlineStyle")).toBe("none");
  });

  it("botoes de mes e passo mostram hover e anel de foco", async () => {
    await ui.mount(cal(week));
    await ui.hover("#st");
    expect(await ui.css("#st", "backgroundColor")).not.toBe(transparent);
    await ui.focusKey("#st2");
    expect(await ui.css("#st2", "outlineStyle")).toBe("solid");
  });

  it("docked: 328px, raio de 16px e sem cabecalho", async () => {
    await ui.mount(cal(week, "dp-docked"));
    expect((await ui.box("#dp")).w).toBe(328);
    expect(await ui.css("#dp", "borderTopLeftRadius")).toBe("16px");
    expect(await ui.css("#head", "display")).toBe("none");
  });

  it("calendario nao passa da largura do container (max-inline-size: 100%)", async () => {
    await ui.mount(`<div style="width:300px">${cal(week)}</div>`);
    expect((await ui.box("#dp")).w).toBe(300);
  });

  it("modal com popover: escondido ate abrir e centralizado na tela", async () => {
    await ui.mount(`<button popovertarget="m" id="o">abrir</button><div id="m" popover class="dp dp-modal">${week}</div>`);
    expect(await ui.css("#m", "display")).toBe("none");
    await ui.page.click("#o");
    expect(await ui.css("#m", "display")).not.toBe("none");
    const b = await ui.box("#m");
    const vp = await ui.page.evaluate(() => ({ w: innerWidth, h: innerHeight }));
    expect(b.x + b.w / 2).toBeCloseTo(vp.w / 2, 0);
    expect(b.y + b.h / 2).toBeCloseTo(vp.h / 2, 0);
    expect(await ui.pseudo("#m", "::backdrop", "backgroundColor")).not.toBe(transparent);
  });

  it("campo de data nativo: 56px de altura, ate 280px de largura, rotulo sobre a borda", async () => {
    await ui.mount('<label class="dp-field" id="f"><span class="dp-field-label" id="l">Data</span><input type="date" id="i"></label>');
    expect((await ui.box("#i")).h).toBe(56);
    expect((await ui.box("#f")).w).toBeLessThanOrEqual(280);
    expect((await ui.box("#l")).y).toBeLessThan((await ui.box("#i")).y);
  });

  it("campo de data: foco muda a cor da borda e do rotulo; desabilitado apagado", async () => {
    await ui.mount('<label class="dp-field"><span class="dp-field-label" id="l">Data</span><input type="date" id="i"></label><input type="date" id="d" disabled>');
    const antes = await ui.css("#i", "borderTopColor");
    await ui.page.focus("#i");
    expect(await ui.css("#i", "borderTopColor")).not.toBe(antes);
    expect(await ui.css("#l", "color")).toBe(await ui.color("var(--clr-primary)"));
    await ui.mount('<label class="dp-field"><input type="date" id="d" disabled></label>');
    expect(await ui.css("#d", "cursor")).toBe("not-allowed");
    expect(await ui.css("#d", "opacity")).toBe("0.38");
  });

  it("variaveis --dp-accent, --dp-width e --dp-radius", async () => {
    await ui.mount(cal(day(1, 'aria-selected="true"'), "", "--dp-accent: rgb(255, 0, 0); --dp-width: 20rem; --dp-radius: 1rem"));
    expect(await bg("#d1")).toBe("rgb(255, 0, 0)");
    expect((await ui.box("#dp")).w).toBe(320);
    expect(await ui.css("#dp", "borderTopLeftRadius")).toBe("16px");
  });

  it("utilitario d-none vence o componente", async () => {
    await ui.mount(cal(week, "d-none"));
    expect(await ui.css("#dp", "display")).toBe("none");
  });

  it("escala com o rem (html 24px => 540px, raio 42px, dia 72x60, titulo 42px)", async () => {
    await ui.mount(cal(week), { fontSize: "24px" });
    expect((await ui.box("#dp")).w).toBe(540);
    expect(await ui.css("#dp", "borderTopLeftRadius")).toBe("42px");
    expect(await ui.box("#d1")).toMatchObject({ w: 72, h: 60 });
    expect(await ui.css("#hl", "fontSize")).toBe("42px");
    expect(await ui.pseudo("#d1", "::before", "width")).toBe("60px");
  });
});