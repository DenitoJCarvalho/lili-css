import { describe, expect, it } from "vitest";
import { join } from "node:path";
import { read, src, stripComments } from "../support/helpers";
import { useBrowser } from "../support/browser";

const SIDES = ["Top", "Right", "Bottom", "Left"] as const;
// em LTR; o "fim" de cima e a direita
const CORNERS = ["borderTopLeftRadius", "borderTopRightRadius", "borderBottomRightRadius", "borderBottomLeftRadius"] as const;

const widths = [0, 1, 2, 3, 4, 8];
// prefixo -> lados que ele muda
const sides = { bw: SIDES, bt: ["Top"], bb: ["Bottom"], bs: ["Left"], be: ["Right"] } as const;
const radii = { "0": "0px", sm: "4px", md: "8px", lg: "16px", xl: "24px", full: "9999px", circle: "50%" };
// prefixo -> cantos que ele muda (indices de CORNERS)
const corners = { rd: [0, 1, 2, 3], rdt: [0, 1], rdb: [2, 3], rds: [0, 3], rde: [1, 2] };
const styles = ["none", "solid", "dashed", "dotted", "double"];
const colors = ["primary", "secondary", "success", "danger", "warning", "info", "light", "dark"];

const widthCases = Object.entries(sides).flatMap(([p, s]) => widths.map((n) => ({ cls: `${p}-${n}`, on: s as readonly string[], n })));
const radiusCases = Object.entries(corners).flatMap(([p, on]) => Object.entries(radii).map(([s, v]) => ({ cls: `${p}-${s}`, on, v })));

const box = (cls: string, style = "") => `<div id="a" class="${cls}" style="width:100px;height:60px;color:rgb(10,20,30);${style}">x</div>`;

describe("Utilitarios de borda", () => {
  const ui = useBrowser();
  const all = (props: readonly string[]) =>
    ui.page.$eval("#a", (el, ps) => ps.map((p) => (getComputedStyle(el) as any)[p] as string), props);
  const w = () => all(SIDES.map((s) => `border${s}Width`));
  const st = () => all(SIDES.map((s) => `border${s}Style`));
  const color = () => all(SIDES.map((s) => `border${s}Color`));
  const radius = () => all(CORNERS);

  it("a lista do teste cobre todas as classes do arquivo", () => {
    const css = stripComments(read(join(src, "utilities", "border.css")));
    const inCss = [...css.matchAll(/^\.([a-z]+-[\w-]+)\s*\{/gm)].map((m) => m[1]);
    const expected = [
      ...widthCases.map((c) => c.cls),
      ...radiusCases.map((c) => c.cls),
      ...styles.map((s) => `bstyle-${s}`),
      ...[...colors, "transparent", "current"].map((c) => `bc-${c}`),
    ];
    expect(inCss.sort()).toEqual(expected.sort());
  });

  describe("largura", () => {
    it.each(widthCases)("$cls: $n px, solido, so nos lados certos", async ({ cls, on, n }) => {
      await ui.mount(box(cls));
      expect(await w()).toEqual(SIDES.map((s) => (on.includes(s) ? `${n}px` : "0px")));
      expect(await st()).toEqual(SIDES.map((s) => (on.includes(s) ? "solid" : "none")));
    });

    it("um lado vence os 4 lados, em qualquer ordem no HTML", async () => {
      for (const cls of ["bw-1 bt-4", "bt-4 bw-1"]) {
        await ui.mount(box(cls));
        expect(await w(), cls).toEqual(["4px", "1px", "1px", "1px"]);
      }
    });

    it("RTL: bs- e a direita e be- e a esquerda", async () => {
      await ui.mount(box("bs-4 be-2"), { dir: "rtl" });
      expect(await w()).toEqual(["0px", "4px", "0px", "2px"]);
    });

    it("a borda entra no tamanho definido (box-sizing do reset)", async () => {
      await ui.mount(box("bw-8"));
      expect(await ui.box("#a")).toMatchObject({ w: 100, h: 60 });
    });
  });

  describe("estilo", () => {
    it.each(styles)("bstyle-%s com bw-4 e com cada lado", async (style) => {
      await ui.mount(box(`bw-4 bstyle-${style}`));
      expect(await st()).toEqual(Array(4).fill(style));
      await ui.mount(box(`bt-4 bb-4 bs-4 be-4 bstyle-${style}`));
      expect(await st()).toEqual(Array(4).fill(style));
    });

    it("bstyle- sozinho nao faz nada", async () => {
      await ui.mount(box("bstyle-dashed"));
      expect(await st()).toEqual(Array(4).fill("none"));
    });
  });

  describe("cor", () => {
    it("sem bc-, a borda usa a cor do texto", async () => {
      await ui.mount(box("bw-2"));
      expect(await color()).toEqual(Array(4).fill("rgb(10, 20, 30)"));
    });

    it.each(colors)("bc-%s usa --clr-%s", async (name) => {
      await ui.mount(box(`bw-2 bc-${name}`));
      expect(await color()).toEqual(Array(4).fill(await ui.color(`var(--clr-${name})`)));
    });

    it("bc-transparent e bc-current", async () => {
      await ui.mount(box("bw-2 bc-transparent"));
      expect(await color()).toEqual(Array(4).fill("rgba(0, 0, 0, 0)"));
      await ui.mount(box("bw-2 bc-current"));
      expect(await color()).toEqual(Array(4).fill("rgb(10, 20, 30)"));
    });
  });

  describe("raio", () => {
    it.each(radiusCases)("$cls: $v so nos cantos certos", async ({ cls, on, v }) => {
      await ui.mount(box(cls));
      expect(await radius()).toEqual([0, 1, 2, 3].map((i) => (on.includes(i) ? v : "0px")));
    });

    it("o mais especifico vence: todos < topo/base < inicio/fim", async () => {
      await ui.mount(box("rde-0 rdt-lg rd-md"));
      expect(await radius()).toEqual(["16px", "0px", "0px", "8px"]);
    });

    it("RTL: rds- arredonda o lado direito", async () => {
      await ui.mount(box("rds-md"), { dir: "rtl" });
      expect(await radius()).toEqual(["0px", "8px", "8px", "0px"]);
    });

    it("escala com o rem", async () => {
      await ui.mount(box("rd-md"), { fontSize: "24px" });
      expect(await radius()).toEqual(Array(4).fill("12px"));
    });
  });

  it("as variaveis nao passam para os filhos", async () => {
    await ui.mount(`<div class="bw-4 rd-lg"><div id="a" class="border-width border-radius">x</div></div>`);
    expect(await w()).toEqual(Array(4).fill("0px"));
    expect(await radius()).toEqual(Array(4).fill("0px"));
  });

  it("vence o raio e a cor de um componente (card)", async () => {
    await ui.mount(`<div id="a" class="card card-outlined rd-0 bc-danger">x</div>`);
    expect(await radius()).toEqual(Array(4).fill("0px"));
    expect(await color()).toEqual(Array(4).fill(await ui.color("var(--clr-danger)")));
  });
});