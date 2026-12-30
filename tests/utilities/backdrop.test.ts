import { describe, expect, it } from "vitest";
import { join } from "node:path";
import { read, src, stripComments } from "../support/helpers";
import { useBrowser } from "../support/browser";

type RGB = [number, number, number];

// ordem das funcoes na regra compartilhada, com o valor neutro de cada uma
const neutral = {
  blur: "0px", brightness: "1", contrast: "1", grayscale: "0",
  "hue-rotate": "0deg", invert: "0", saturate: "1", sepia: "0",
};
type Fn = keyof typeof neutral;

const percent = (list: number[]) => list.map((n) => [String(n), String(n / 100)]);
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
];
const cases = groups.flatMap(([prefix, fn, list]) =>
  list.map(([suffix, value]) => ({ cls: `bdf-${prefix}-${suffix}`, fn, value })),
);

const filter = (changes: Partial<Record<Fn, string>> = {}) =>
  Object.entries({ ...neutral, ...changes }).map(([fn, v]) => `${fn}(${v})`).join(" ");

// metade esquerda vermelha e direita branca, com um "vidro" transparente por cima
const scene = (cls: string, style = "", inner = "") =>
  `<div style="position:relative;width:200px;height:100px;background:linear-gradient(to right, rgb(200,0,0) 50%, #fff 50%)">` +
  `<div id="g" class="${cls}" style="position:absolute;inset:0;${style}">${inner}</div></div>`;

describe("Utilitarios de backdrop", () => {
  const ui = useBrowser();
  const applied = () => ui.css("#g", "backdropFilter");
  /**
   * pixel do vidro, a "x" px da esquerda. Fotografa o vidro inteiro: num recorte
   * de 1px (ui.pixel) o Chromium nao desenha o desfoque.
   */
  const at = async (x: number): Promise<RGB> => {
    const png = await ui.page.screenshot({ clip: await ui.box("#g").then((b) => ({ x: b.x, y: b.y, width: b.w, height: b.h })) });
    return ui.page.evaluate(
      async ([b64, px]) => {
        const img = new Image();
        img.src = `data:image/png;base64,${b64}`;
        await img.decode();
        const c = document.createElement("canvas");
        c.width = img.width;
        c.height = img.height;
        const g = c.getContext("2d")!;
        g.drawImage(img, 0, 0);
        const d = g.getImageData(px, 50, 1, 1).data;
        return [d[0], d[1], d[2]] as [number, number, number];
      },
      [png.toString("base64"), x] as const,
    );
  };
  /** como o navegador informa a mesma lista escrita direto */
  const computed = (value: string) =>
    ui.page.evaluate((v) => {
      const el = document.createElement("div");
      el.style.backdropFilter = v;
      document.body.appendChild(el);
      const out = getComputedStyle(el).backdropFilter;
      el.remove();
      return out;
    }, value);

  it("a lista do teste cobre todas as classes do arquivo", () => {
    const css = stripComments(read(join(src, "utilities", "backdrop.css")));
    const inCss = [...css.matchAll(/^\.(bdf-[\w-]+)\s*\{/gm)].map((m) => m[1]);
    expect(inCss.sort()).toEqual(cases.map((c) => c.cls).sort());
  });

  it("o dist mantem a propriedade com e sem o prefixo -webkit- (Safari antigo)", () => {
    for (const file of ["lili.css", "lili.min.css"]) {
      const dist = read(join(src, "..", "dist", file));
      expect(dist, file).toContain("-webkit-backdrop-filter:");
      expect(dist, file).toMatch(/[;{]\s*backdrop-filter:/);
    }
  });

  it.each(cases)("$cls aplica $fn($value) e deixa o resto neutro", async ({ cls, fn, value }) => {
    await ui.mount(scene(cls));
    expect(await applied()).toBe(await computed(filter({ [fn]: value })));
  });

  it("varias classes se somam, depois ou antes de outra classe", async () => {
    await ui.mount(scene("outra bdf-blur-12 bdf-sat-150 bdf-bright-90"));
    expect(await applied()).toBe(await computed(filter({ blur: "12px", saturate: "1.5", brightness: "0.9" })));
  });

  it("sem classe nao ha filtro; a variavel nao passa para os filhos", async () => {
    await ui.mount(scene("", "", `<div id="f" class="backdrop-filter">x</div>`).replace('class=""', 'class="bdf-blur-8"'));
    expect(await ui.css("#f", "backdropFilter")).toBe(await computed(filter()));
    await ui.mount(scene(""));
    expect(await applied()).toBe("none");
  });

  it("valor proprio pela variavel, com a classe .backdrop-filter", async () => {
    await ui.mount(scene("backdrop-filter", "--backdrop-blur: 3px"));
    expect(await applied()).toBe(await computed(filter({ blur: "3px" })));
  });

  describe("o efeito na tela (pixel)", () => {
    it("sem classe o fundo aparece como e", async () => {
      await ui.mount(scene(""));
      expect(await at(50)).toEqual([200, 0, 0]);
      expect(await at(150)).toEqual([255, 255, 255]);
    });

    it("bright-0 escurece tudo o que esta atras", async () => {
      await ui.mount(scene("bdf-bright-0"));
      expect(await at(50)).toEqual([0, 0, 0]);
      expect(await at(150)).toEqual([0, 0, 0]);
    });

    it("invert-100 inverte o fundo", async () => {
      await ui.mount(scene("bdf-invert-100"));
      expect(await at(50)).toEqual([55, 255, 255]);
      expect(await at(150)).toEqual([0, 0, 0]);
    });

    it("gscale-100 tira a cor do fundo", async () => {
      await ui.mount(scene("bdf-gscale-100"));
      const [r, g, b] = await at(50);
      expect(Math.max(r, g, b) - Math.min(r, g, b)).toBeLessThanOrEqual(2);
    });

    it("blur mistura as cores na divisa", async () => {
      await ui.mount(scene("bdf-blur-16"));
      const [, g] = await at(100);
      expect(g).toBeGreaterThan(60);
      expect(g).toBeLessThan(195);
    });

    it("nao afeta o conteudo do proprio elemento", async () => {
      await ui.mount(scene("bdf-invert-100", "", `<div style="width:40px;height:100px;background:rgb(0,128,0)"></div>`));
      expect(await at(20)).toEqual([0, 128, 0]);
      expect(await at(60)).toEqual([55, 255, 255]);
    });

    it("com fundo opaco nao aparece nada de tras", async () => {
      await ui.mount(scene("bdf-invert-100", "background: rgb(0,0,255)"));
      expect(await at(50)).toEqual([0, 0, 255]);
    });
  });
});