import { describe, expect, it } from "vitest";
import { useBrowser } from "../support/browser";

const items = (n: number, cls = "") =>
  Array.from({ length: n }, (_, i) => `
    <li class="carousel-item ${cls}" id="i${i}">
      <span style="display:block;height:100%;background:#888"></span>
      <span class="carousel-caption" id="c${i}">L${i}</span>
    </li>`).join("");
const car = (inner: string, cls = "", style = "") => `
  <ul class="carousel ${cls}" id="c" tabindex="0" style="width:600px;${style}">${inner}</ul>
`;

describe("Componente Carousel", () => {
  const ui = useBrowser();

  it("faixa horizontal com scroll-snap obrigatorio e 8px de espaco", async () => {
    await ui.mount(car(items(6)));
    expect(await ui.css("#c", "display")).toBe("flex");
    expect(await ui.css("#c", "overflowX")).toBe("auto");
    expect(await ui.css("#c", "scrollSnapType")).toMatch(/x mandatory/);
    expect(await ui.css("#c", "columnGap")).toBe("8px");
  });

  it("rola de verdade (conteudo maior que a faixa)", async () => {
    await ui.mount(car(items(6)));
    const r = await ui.page.evaluate(() => {
      const e = document.getElementById("c")!;
      return e.scrollWidth > e.clientWidth;
    });
    expect(r).toBe(true);
  });

  it("item: raio de 28px, snap alinhado e legenda sobreposta", async () => {
    await ui.mount(car(items(4)));
    expect(await ui.css("#i0", "borderTopLeftRadius")).toBe("28px");
    expect(await ui.css("#i0", "scrollSnapAlign")).not.toBe("none");
    expect(await ui.css("#c0", "position")).toBe("absolute");
  });

  it("tamanhos: md = 60% do grande, sm = 56px", async () => {
    await ui.mount(car(items(1) + '<li class="carousel-item carousel-item-md" id="md"></li><li class="carousel-item carousel-item-sm" id="sm"></li>'));
    const big = (await ui.box("#i0")).w;
    expect((await ui.box("#md")).w).toBeCloseTo(big * 0.6, 0);
    expect((await ui.box("#sm")).w).toBe(56);
  });

  it("carousel-full: um item por tela, sem cantos arredondados", async () => {
    await ui.mount(car(items(3), "carousel-full"));
    expect((await ui.box("#i0")).w).toBe(600);
    expect(await ui.css("#i0", "borderTopLeftRadius")).toBe("0px");
  });

  it("carousel-hero: item grande mostrando a ponta do proximo", async () => {
    await ui.mount(car(items(3), "carousel-hero"));
    const w = (await ui.box("#i0")).w;
    expect(w).toBeGreaterThan(400);
    expect(w).toBeLessThan(600 - 20);
    expect((await ui.box("#i1")).x).toBeLessThan(600);
  });

  it("carousel-center: primeiro item comeca com folga para centralizar", async () => {
    await ui.mount(car(items(5), "carousel-center"));
    const a = await ui.box("#c");
    expect((await ui.box("#i0")).x - a.x).toBeGreaterThan(8);
  });

  it("variaveis --carousel-item, --carousel-height e --carousel-radius", async () => {
    await ui.mount(car(items(3), "", "--carousel-item: 240px; --carousel-height: 300px; --carousel-radius: 1rem"));
    expect(await ui.box("#i0")).toMatchObject({ w: 240, h: 300 });
    expect(await ui.css("#i0", "borderTopLeftRadius")).toBe("16px");
  });

  it("item clicavel: cursor pointer e foco por teclado com anel", async () => {
    await ui.mount(car('<a class="carousel-item" id="a" href="#">x</a>'));
    expect(await ui.css("#a", "cursor")).toBe("pointer");
    await ui.focusKey("#a");
    expect(await ui.css("#a", "outlineStyle")).toBe("solid");
  });

  it("a faixa recebe foco e rola com as setas", async () => {
    await ui.mount(car(items(8)));
    await ui.page.focus("#c");
    await ui.page.keyboard.press("ArrowRight");
    await ui.page.waitForTimeout(400);
    expect(await ui.page.evaluate(() => document.getElementById("c")!.scrollLeft)).toBeGreaterThan(0);
  });

  it("RTL: a faixa comeca pela direita", async () => {
    await ui.mount(car(items(4)), { dir: "rtl" });
    const a = await ui.box("#c");
    expect((await ui.box("#i0")).r).toBeLessThanOrEqual(a.r + 1);
    expect((await ui.box("#i0")).r).toBeGreaterThan(a.r - 40);
  });

  it("escala com o rem (html 24px => raio de 42px)", async () => {
    await ui.mount(car(items(2)), { fontSize: "24px" });
    expect(await ui.css("#i0", "borderTopLeftRadius")).toBe("42px");
    expect(await ui.css("#c", "columnGap")).toBe("12px");
    expect((await ui.box("#i0")).w).toBeCloseTo(279, 0);
  });
});