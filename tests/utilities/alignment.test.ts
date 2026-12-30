import { describe, expect, it } from "vitest";
import { join } from "node:path";
import { read, src, stripComments } from "../support/helpers";
import { useBrowser } from "../support/browser";

const families = {
  ai: ["alignItems", "normal", "start=flex-start end=flex-end center=center baseline=baseline stretch=stretch"],
  jc: ["justifyContent", "normal", "start=flex-start end=flex-end center=center between=space-between around=space-around evenly=space-evenly"],
  ac: ["alignContent", "normal", "start=flex-start end=flex-end center=center between=space-between around=space-around evenly=space-evenly stretch=stretch"],
  as: ["alignSelf", "auto", "auto=auto start=flex-start end=flex-end center=center baseline=baseline stretch=stretch"],
  ji: ["justifyItems", "normal", "start=start end=end center=center stretch=stretch"],
} as const;

const cases = Object.entries(families).flatMap(([prefix, [prop, initial, list]]) =>
  list.split(" ").map((pair) => {
    const [suffix, value] = pair.split("=");
    return { cls: `${prefix}-${suffix}`, prop: prop as string, initial: initial as string, value };
  }),
);

// container de 300x200 com um item de 50x40
const flex = (cls: string, item = "") =>
  `<div id="c" class="${cls}" style="display:flex;width:300px;height:200px">` +
  `<div id="i" class="${item}" style="width:50px;min-height:40px">x</div></div>`;

describe("Utilitarios de alinhamento", () => {
  const ui = useBrowser();
  /** posicao e tamanho do item dentro do container */
  const item = async (id = "#i") => {
    const c = await ui.box("#c");
    const i = await ui.box(id);
    return { x: i.x - c.x, y: i.y - c.y, w: i.w, h: i.h };
  };

  /**
   * Como o navegador informa um valor escrito direto. O nome pode mudar entre
   * versoes (no Chrome 158+, "flex-start" e lido como "flow-start").
   */
  const computed = (prop: string, value: string) =>
    ui.page.evaluate(
      ([p, v]) => {
        const el = document.createElement("div");
        (el.style as any)[p] = v;
        document.body.appendChild(el);
        const out = (getComputedStyle(el) as any)[p] as string;
        el.remove();
        return out;
      },
      [prop, value] as const,
    );

  it("a lista do teste cobre todas as classes do arquivo", () => {
    const css = stripComments(read(join(src, "utilities", "alignment.css")));
    const inCss = [...css.matchAll(/^\.((?:ai|jc|ac|as|ji)-[\w-]+)\s*\{/gm)].map((m) => m[1]);
    expect(inCss.sort()).toEqual(cases.map((c) => c.cls).sort());
  });

  it.each(cases)("$cls aplica $prop: $value", async ({ cls, prop, value }) => {
    // sozinha, depois de outra classe e junto de uma sem prefixo: os tres casos do seletor
    for (const classes of [cls, `outra ${cls}`, `${cls} outra`]) {
      await ui.mount(`<div id="c" class="${classes}"></div>`);
      expect(await ui.css("#c", prop), classes).toBe(await computed(prop, value));
    }
  });

  it("sem classe, tudo fica no valor padrao; as classes nao passam para os filhos", async () => {
    await ui.mount(flex("ai-center jc-center ac-center ji-center as-center"));
    for (const [prop, initial] of Object.values(families)) {
      expect(await ui.css("#i", prop), prop).toBe(initial);
    }
  });

  it.each([
    ["ai-start", "jc-start", 0, 0],
    ["ai-center", "jc-center", 125, 80],
    ["ai-end", "jc-end", 250, 160],
  ])("flex: %s %s posiciona o item", async (ai, jc, x, y) => {
    await ui.mount(flex(`${ai} ${jc}`));
    expect(await item()).toMatchObject({ x, y, w: 50, h: 40 });
  });

  it("flex: ai-stretch estica o item na altura toda", async () => {
    await ui.mount(flex("ai-stretch"));
    expect((await item()).h).toBe(200);
  });

  it("jc-between, jc-around e jc-evenly distribuem o espaco", async () => {
    // 3 itens de 50px em 300px: sobram 150px
    const three = (cls: string) =>
      `<div id="c" class="${cls}" style="display:flex;width:300px">` +
      [0, 1, 2].map((n) => `<div id="i${n}" style="width:50px">x</div>`).join("") + `</div>`;
    const xs = async (cls: string) => {
      await ui.mount(three(cls));
      return [(await item("#i0")).x, (await item("#i1")).x, (await item("#i2")).x];
    };
    expect(await xs("jc-between")).toEqual([0, 125, 250]);
    expect(await xs("jc-around")).toEqual([25, 125, 225]);
    expect(await xs("jc-evenly")).toEqual([37.5, 125, 212.5]);
  });

  it("ac-*: move as linhas quando ha quebra", async () => {
    // duas linhas de 40px em 200px de altura
    const wrap = (cls: string) =>
      `<div id="c" class="${cls}" style="display:flex;flex-wrap:wrap;width:100px;height:200px">` +
      [0, 1].map((n) => `<div id="i${n}" style="width:100px;height:40px"></div>`).join("") + `</div>`;
    for (const [cls, ys] of [["ac-start", [0, 40]], ["ac-center", [60, 100]], ["ac-end", [120, 160]], ["ac-between", [0, 160]]] as const) {
      await ui.mount(wrap(cls));
      expect([(await item("#i0")).y, (await item("#i1")).y], cls).toEqual(ys);
    }
  });

  it.each([
    ["as-start", 0, 40],
    ["as-center", 80, 40],
    ["as-end", 160, 40],
    ["as-stretch", 0, 200],
  ])("%s no item vence o ai-center do container", async (cls, y, h) => {
    await ui.mount(flex("ai-center", cls));
    expect(await item()).toMatchObject({ y, h });
  });

  it.each([
    ["ji-start", 0, 50],
    ["ji-center", 125, 50],
    ["ji-end", 250, 50],
  ])("grid: %s posiciona o item na horizontal", async (cls, x, w) => {
    await ui.mount(flex(cls).replace("display:flex", "display:grid"));
    expect(await item()).toMatchObject({ x, w });
  });

  it("RTL: start fica a direita", async () => {
    await ui.mount(flex("jc-start"), { dir: "rtl" });
    expect((await item()).x).toBe(250);
  });

  it("junto com as classes do framework (d-flex) e sobre um componente", async () => {
    await ui.mount(`<div id="c" class="d-flex ai-center jc-center" style="width:300px;height:200px"><div id="i" style="width:50px;height:40px"></div></div>`);
    expect(await item()).toMatchObject({ x: 125, y: 80 });
    await ui.mount(`<div id="c" class="toolbar jc-end"><button class="toolbar-item">a</button></div>`);
    expect(await ui.css("#c", "justifyContent")).toBe(await computed("justifyContent", "flex-end"));
  });
});