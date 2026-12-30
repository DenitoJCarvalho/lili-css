import { describe, expect, it } from "vitest";
import { join } from "node:path";
import { read, src, stripComments } from "../support/helpers";
import { useBrowser } from "../support/browser";

const cases = [
  ["ar-square", "1 / 1", 144],
  ["ar-video", "16 / 9", 81],
  ["ar-21-9", "21 / 9", 61.71],
  ["ar-4-3", "4 / 3", 108],
  ["ar-3-2", "3 / 2", 96],
  ["ar-3-4", "3 / 4", 192],
  ["ar-2-3", "2 / 3", 216],
  ["ar-9-16", "9 / 16", 256],
] as const;

// largura de 144px: a altura sai da proporcao
const box = (cls: string, style = "") => `<div id="a" class="${cls}" style="width:144px;${style}"></div>`;
// imagem 1x1 (transparente), ou seja, proporcao natural 1:1
const PIXEL = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";

describe("Utilitario aspect-ratio", () => {
  const ui = useBrowser();
  const ratio = () => ui.css("#a", "aspectRatio");
  const height = async () => (await ui.box("#a")).h;

  it("a lista do teste cobre todas as classes do arquivo", () => {
    const css = stripComments(read(join(src, "utilities", "aspect-ratio.css")));
    const inCss = [...css.matchAll(/^\.(ar-[\w-]+)\s*\{/gm)].map((m) => m[1]);
    expect(inCss.sort()).toEqual(["ar-auto", ...cases.map((c) => c[0])].sort());
  });

  it.each(cases)("%s: proporcao %s (144px de largura)", async (cls, value, h) => {
    await ui.mount(box(cls));
    expect(await ratio()).toBe(value);
    expect(await height()).toBeCloseTo(h, 1);
  });

  it("classe depois ou antes de outra tambem vale", async () => {
    for (const cls of ["outra ar-square", "ar-square outra"]) {
      await ui.mount(box(cls));
      expect(await height(), cls).toBe(144);
    }
  });

  it("ar-auto e sem classe: a altura vem do conteudo", async () => {
    for (const cls of ["ar-auto", ""]) {
      await ui.mount(box(cls));
      expect(await ratio()).toBe("auto");
      expect(await height()).toBe(0);
    }
  });

  it("com a altura definida, a largura sai da proporcao", async () => {
    await ui.mount(`<div id="a" class="ar-video" style="height:90px;width:max-content"></div>`);
    expect((await ui.box("#a")).w).toBe(160);
  });

  it("largura e altura definidas: a proporcao e ignorada", async () => {
    await ui.mount(box("ar-square", "height:30px"));
    expect(await height()).toBe(30);
  });

  it("conteudo maior que a proporcao estica a caixa em vez de vazar", async () => {
    await ui.mount(`<div id="a" class="ar-square" style="width:144px"><div style="height:200px"></div></div>`);
    expect(await height()).toBe(200);
  });

  it("img: a classe vence a proporcao natural", async () => {
    await ui.mount(`<img id="a" class="ar-video" style="width:144px" src="${PIXEL}" alt="">`);
    await ui.page.$eval("#a", (e) => (e as HTMLImageElement).decode());
    expect(await height()).toBe(81);
  });

  it("proporcao propria pela variavel --aspect-ratio", async () => {
    await ui.mount(box("aspect-ratio", "--aspect-ratio: 5 / 2"));
    expect(await height()).toBeCloseTo(57.6, 1);
  });

  it("valor invalido cai em auto", async () => {
    await ui.mount(box("aspect-ratio", "--aspect-ratio: abc"));
    expect(await ratio()).toBe("auto");
    expect(await height()).toBe(0);
  });

  it("a variavel nao passa para os filhos", async () => {
    await ui.mount(`<div class="ar-square" style="width:144px"><div id="a" class="aspect-ratio"></div></div>`);
    expect(await ratio()).toBe("auto");
  });

  it("junto com os utilitarios de largura (w-100)", async () => {
    await ui.mount(`<div style="width:320px"><div id="a" class="w-100 ar-video"></div></div>`);
    expect(await ui.box("#a")).toMatchObject({ w: 320, h: 180 });
  });
});