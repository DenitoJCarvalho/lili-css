import { describe, expect, it } from "vitest";
import { join } from "node:path";
import { listCss, read, src, stripComments } from "../support/helpers";
import { useBrowser } from "../support/browser";

type RGB = [number, number, number];

// ordem das funcoes na regra compartilhada, com o valor neutro de cada uma
const neutral = {
  blur: "0px", brightness: "1", contrast: "1", grayscale: "0",
  "hue-rotate": "0deg", invert: "0", saturate: "1", sepia: "0",
  "drop-shadow": "0 0 0 transparent",
};
type Fn = keyof typeof neutral;

const percent = (list: number[]) => list.map((n) => [String(n), String(n / 100)]);
const shadows = [
  ["none", "0 0 0 transparent"],
  ["sm", "0 1px 1px rgb(0 0 0 / 0.05)"],
  ["md", "0 4px 3px rgb(0 0 0 / 0.07)"],
  ["lg", "0 10px 8px rgb(0 0 0 / 0.04)"],
  ["xl", "0 20px 13px rgb(0 0 0 / 0.03)"],
];
// prefixo da classe, funcao CSS, [sufixo, valor]
const groups: [string, Fn, string[][]][] = [
  ["blur", "blur", [0, 1, 2, 4, 8, 12, 16, 24, 32, 48, 64].map((n) => [String(n), `${n}px`])],
  ["bright", "brightness", percent([0, 50, 75, 90, 95, 100, 105, 110, 125, 150, 200])],
  ["contrast", "contrast", percent([0, 50, 75, 100, 125, 150, 200])],
  ["gscale", "grayscale", percent([0, 25, 50, 75, 100])],
  ["hue", "hue-rotate", [0, 15, 30, 60, 90, 180].map((n) => [String(n), `${n}deg`])],
  ["invert", "invert", percent([0, 50, 100])],
  ["sat", "saturate", percent([0, 50, 100, 150, 200])],
  ["sepia", "sepia", percent([0, 50, 100])],
  ["dshadow", "drop-shadow", shadows],
];
const cases = groups.flatMap(([prefix, fn, list]) =>
  list.map(([suffix, value]) => ({ cls: `${prefix}-${suffix}`, fn, value })),
);

const chain = (changes: Partial<Record<Fn, string>> = {}) =>
  Object.entries({ ...neutral, ...changes }).map(([fn, v]) => `${fn}(${v})`).join(" ");

describe("Utilitarios de filter", () => {
  const ui = useBrowser();
  const filterOf = (sel = "#a") => ui.css(sel, "filter");

  // valor computado de um filter escrito a mao, para comparar no mesmo formato
  const computed = (value: string) =>
    ui.page.evaluate((v) => {
      const el = document.body.appendChild(document.createElement("div"));
      el.style.filter = v;
      const result = getComputedStyle(el).filter;
      el.remove();
      return result;
    }, value);

  // quadrado colorido 100x100 no canto da pagina
  const square = async (cls: string, color: string): Promise<RGB> => {
    await ui.mount(`<div class="${cls}" style="width:100px;height:100px;background:${color}"></div>`);
    return ui.pixel(50, 50);
  };

  it("a lista do teste cobre todas as classes do arquivo", () => {
    const css = stripComments(read(join(src, "utilities", "filter.css")));
    const inCss = [...css.matchAll(/^\.([a-z]+-[\w-]+)\s*\{/gm)].map((m) => m[1]);
    expect(inCss.sort()).toEqual(cases.map((c) => c.cls).sort());
  });

  it.each(cases)("$cls", async ({ cls, fn, value }) => {
    await ui.mount(`<div id="a" class="outra ${cls}">x</div>`);
    expect(await filterOf()).toBe(await computed(chain({ [fn]: value })));
  });

  it("classes diferentes combinam", async () => {
    await ui.mount(`<div id="a" class="blur-4 gscale-100 sat-150 dshadow-md">x</div>`);
    const expected = chain({ blur: "4px", grayscale: "1", saturate: "1.5", "drop-shadow": shadows[2][1] });
    expect(await filterOf()).toBe(await computed(expected));
  });

  it("classe .filter comeca neutra e aceita as variaveis no style", async () => {
    await ui.mount(`<div id="a" class="filter">x</div>`);
    expect(await filterOf()).toBe(await computed(chain()));
    await ui.mount(`<div id="a" class="filter" style="--blur: 3px; --brightness: 120%; --drop-shadow: 2px 2px 4px red">x</div>`);
    const expected = chain({ blur: "3px", brightness: "120%", "drop-shadow": "2px 2px 4px red" });
    expect(await filterOf()).toBe(await computed(expected));
  });

  it("valor invalido na variavel volta ao neutro", async () => {
    await ui.mount(`<div id="a" class="filter" style="--blur: muito; --sepia: 50%">x</div>`);
    expect(await filterOf()).toBe(await computed(chain({ sepia: "50%" })));
  });

  it("as variaveis nao passam para os filhos", async () => {
    await ui.mount(`<div class="blur-8"><div id="a" class="gscale-100">x</div></div>`);
    expect(await filterOf()).toBe(await computed(chain({ grayscale: "1" })));
  });

  it("sem classe de filter o elemento fica sem filter", async () => {
    await ui.mount(`<div id="a" class="outra">x</div>`);
    expect(await filterOf()).toBe("none");
  });

  it("nenhuma classe de componente ativa a regra por engano", () => {
    const prefix = new RegExp(`^(${groups.map(([p]) => p).join("|")})-`);
    const classes = listCss(join(src, "components")).flatMap((f) =>
      [...stripComments(read(f)).matchAll(/([^{};]+)\{/g)]
        .flatMap((m) => [...m[1].matchAll(/\.([a-zA-Z][\w-]*)/g)].map((c) => c[1])),
    );
    expect(classes.length).toBeGreaterThan(100);
    expect(classes.filter((c) => prefix.test(c))).toEqual([]);
  });

  it("gscale-100 deixa em preto e branco", async () => {
    const [r, g, b] = await square("gscale-100", "rgb(200,0,0)");
    expect(Math.abs(r - g)).toBeLessThanOrEqual(2);
    expect(Math.abs(g - b)).toBeLessThanOrEqual(2);
  });

  it("invert-100 inverte as cores e bright-0 deixa preto", async () => {
    expect(await square("invert-100", "rgb(255,0,0)")).toEqual([0, 255, 255]);
    expect(await square("bright-0", "rgb(255,0,0)")).toEqual([0, 0, 0]);
  });

  it("blur espalha a cor para fora do elemento", async () => {
    await square("outra", "rgb(0,0,0)");
    expect(await ui.pixel(103, 50)).toEqual([255, 255, 255]);
    await square("blur-8", "rgb(0,0,0)");
    expect((await ui.pixel(103, 50))[0]).toBeLessThan(230);
  });

  it("dshadow segue o desenho, nao a caixa", async () => {
    // caixa transparente com um bloco so na metade esquerda
    await ui.mount(
      `<div class="filter" style="width:100px;height:50px;--drop-shadow: 0 50px 0 rgb(0,0,255)">` +
        `<div style="width:50px;height:50px;background:rgb(255,0,0)"></div></div>`,
    );
    expect(await ui.pixel(25, 75)).toEqual([0, 0, 255]);
    expect(await ui.pixel(75, 75)).toEqual([255, 255, 255]);
  });

  it("vale tambem em componentes", async () => {
    await ui.mount(`<button id="a" class="btn gscale-100">ok</button><div id="b" class="card blur-2">x</div>`);
    expect(await filterOf("#a")).toBe(await computed(chain({ grayscale: "1" })));
    expect(await filterOf("#b")).toBe(await computed(chain({ blur: "2px" })));
  });
});