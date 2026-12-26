import { describe, expect, it } from "vitest";
import { useBrowser } from "../support/browser";

type RGB = [number, number, number];

const transparent = "rgba(0, 0, 0, 0)";

const icon = `<span class="tab-icon" aria-hidden="true">★</span>`;

const label = (text: string, id: string) => `<span class="tab-label" id="l-${id}">${text}</span>`;

const tab = (id: string, extra = "", inner = label("Voos", id)) =>`
  <button class="tab" role="tab" id="${id}" aria-selected="false" ${extra}>
    ${inner}
  </button>
`;

const on = (id: string, extra = "", inner = label("Voos", id)) =>
  tab(id, extra, inner).replace('aria-selected="false"', 'aria-selected="true"');

const tabs = (inner: string, cls = "") => `
  <div style="padding:40px">
    <div style="width:400px">
      <div class="tabs ${cls}" id="list" role="tablist">
        ${inner}
      </div>
    </div>
  </div>
`;

describe("Componente Tabs", () => {
  const ui = useBrowser();
  const away = () => ui.page.mouse.move(1270, 790);
  const layer = (id: string) => ui.pseudo(id, "::before", "backgroundColor");
  const indicator = (id: string) => ui.pseudo(id, "::after", "opacity");
  const primary = () => ui.color("var(--clr-primary)");
  const tint = (color: string, pct: number) => ui.color(`color-mix(in oklab, ${color} ${pct}%, transparent)`);
  const grey = () => tint("CanvasText", 38);

  /** trecho (em px, relativo a aba) pintado na cor do tema na linha do indicador */
  const painted = async (id: string) => {
    const b = await ui.box(id);
    const png = await ui.page.screenshot({ clip: { x: b.x, y: b.b - 1, width: b.w, height: 1 } });
    return ui.page.evaluate(async (b64) => {
      const img = new Image();
      img.src = `data:image/png;base64,${b64}`;
      await img.decode();
      const c = document.createElement("canvas");
      c.width = img.width;
      const g = c.getContext("2d")!;
      g.drawImage(img, 0, 0);
      const d = g.getImageData(0, 0, img.width, 1).data;
      const xs: number[] = [];
      for (let x = 0; x < img.width; x++) if (d[x * 4] < 100 && d[x * 4 + 2] > 200) xs.push(x);
      return xs.length ? { from: xs[0], to: xs.at(-1)! + 1 } : null;
    }, png.toString("base64"));
  };
  /** o indicador cobre de "from" a "to", com folga de 2px (antialias) */
  const expectSpan = async (id: string, from: number, to: number) => {
    const s = await painted(id);
    expect(s, `${id} sem indicador`).not.toBeNull();
    expect(Math.abs(s!.from - from), `inicio ${s!.from} != ${from}`).toBeLessThanOrEqual(2);
    expect(Math.abs(s!.to - to), `fim ${s!.to} != ${to}`).toBeLessThanOrEqual(2);
  };

  it("barra: flex, largura total e linha de 1px embaixo", async () => {
    await ui.mount(tabs(on("a") + tab("b")));
    expect(await ui.css("#list", "display")).toBe("flex");
    expect(await ui.css("#list", "borderBottomWidth")).toBe("1px");
    expect((await ui.box("#list")).w).toBe(400);
  });

  it("abas dividem a largura, com 48px de altura, texto de 14px e peso 500", async () => {
    await ui.mount(tabs(on("a") + tab("b", "", label("Hoteis e pousadas", "b"))));
    expect(await ui.box("#a")).toMatchObject({ w: 200, h: 48 });
    expect((await ui.box("#b")).w).toBe(200);
    expect(await ui.css("#a", "fontSize")).toBe("14px");
    expect(await ui.css("#a", "fontWeight")).toBe("500");
    expect(await ui.css("#a", "cursor")).toBe("pointer");
  });

  it("selecionada: cor do tema e indicador visivel; a outra nao", async () => {
    await ui.mount(tabs(on("a") + tab("b")));
    expect(await ui.css("#a", "color")).toBe(await primary());
    expect(await ui.css("#b", "color")).not.toBe(await primary());
    expect(await indicator("#a")).toBe("1");
    expect(await indicator("#b")).toBe("0");
  });

  it.each(["ltr", "rtl"] as const)("%s: indicador primario de 3px com a largura do texto", async (dir) => {
    await ui.mount(tabs(on("a") + tab("b")), { dir });
    const a = await ui.box("#a");
    const l = await ui.box("#l-a");
    expect(await ui.pseudo("#a", "::after", "height")).toBe("3px");
    await expectSpan("#a", l.x - a.x, l.r - a.x);
  });

  it("aba so com icone: o indicador aparece, recuado 16px", async () => {
    await ui.mount(tabs(on("a", 'aria-label="Voos"', icon) + tab("b", 'aria-label="Hoteis"', icon)));
    await expectSpan("#a", 16, 184);
  });

  it("aba com texto sem .tab-label: o indicador aparece, recuado 16px", async () => {
    await ui.mount(tabs(on("a", "", "Voos") + tab("b", "", "Hoteis")));
    await expectSpan("#a", 16, 184);
  });

  it("secundarias: indicador de 2px na largura toda", async () => {
    await ui.mount(tabs(on("a") + tab("b"), "tabs-secondary"));
    expect(await ui.pseudo("#a", "::after", "height")).toBe("2px");
    expect(await ui.pseudo("#a", "::after", "borderTopLeftRadius")).toBe("0px");
    await expectSpan("#a", 0, 200);
  });

  it("icone e texto: primarias empilham em 64px; secundarias ficam lado a lado em 48px", async () => {
    const both = icon + label("Voos", "a");
    await ui.mount(tabs(on("a", "", both) + tab("b")));
    expect((await ui.box("#a")).h).toBe(64);
    expect(await ui.css("#a", "flexDirection")).toBe("column");
    expect(await ui.box(".tab-icon")).toMatchObject({ w: 24, h: 24 });
    expect((await ui.box(".tab-icon")).b).toBeLessThanOrEqual((await ui.box("#l-a")).y);
    await ui.mount(tabs(on("a", "", both) + tab("b"), "tabs-secondary"));
    expect((await ui.box("#a")).h).toBe(48);
    expect((await ui.box(".tab-icon")).r).toBeLessThan((await ui.box("#l-a")).x);
  });

  it("tabs-scroll: cada aba com a largura do conteudo (minimo 80px) e a barra rola", async () => {
    const many = Array.from({ length: 8 }, (_, i) => tab(`t${i}`, "", label(i ? "Uma aba bem comprida" : "Oi", `t${i}`)));
    await ui.mount(tabs(many.join(""), "tabs-scroll"));
    expect((await ui.box("#t0")).w).toBe(80);
    expect((await ui.box("#t1")).w).toBeGreaterThan(150);
    const size = await ui.page.$eval("#list", (e) => [e.scrollWidth, e.clientWidth]);
    expect(size[0]).toBeGreaterThan(size[1]);
    expect(await ui.css("#list", "overflowX")).toBe("auto");
  });

  it("hover: camada de 8% na cor do texto da aba", async () => {
    await ui.mount(tabs(on("a") + tab("b")));
    await away();
    expect(await layer("#a")).toBe(transparent);
    await ui.hover("#a");
    expect(await layer("#a")).toBe(await tint("var(--clr-primary)", 8));
  });

  it("pressionado: camada de 10%", async () => {
    await ui.mount(tabs(on("a") + tab("b")));
    await ui.pressing("#a", async () => expect(await layer("#a")).toBe(await tint("var(--clr-primary)", 10)));
  });

  it("foco por teclado: anel de 2px por dentro da aba", async () => {
    await ui.mount(tabs(on("a") + tab("b")));
    await ui.focusKey("#a");
    expect(await ui.pseudo("#a", "::before", "outlineStyle")).toBe("solid");
    expect(await ui.pseudo("#a", "::before", "outlineWidth")).toBe("2px");
    expect(await ui.pseudo("#a", "::before", "outlineOffset")).toBe("-2px");
    expect(await ui.css("#a", "outlineStyle")).toBe("none");
  });

  it.each(["disabled", 'aria-disabled="true"'])("%s: cinza, not-allowed e sem camada no hover e no clique", async (attr) => {
    await ui.mount(tabs(on("a", attr) + tab("b")));
    expect(await ui.css("#a", "color")).toBe(await grey());
    expect(await ui.css("#a", "cursor")).toBe("not-allowed");
    expect(await ui.pseudo("#a", "::after", "backgroundColor")).toBe(await grey());
    await ui.page.hover("#a", { force: true });
    expect(await layer("#a")).toBe(transparent);
    await ui.page.mouse.down();
    expect(await layer("#a")).toBe(transparent);
    await ui.page.mouse.up();
  });

  it("--tab-accent troca a cor do texto e do indicador", async () => {
    await ui.mount(tabs(on("a") + tab("b")).replace('role="tablist"', 'role="tablist" style="--tab-accent: rgb(255, 0, 0)"'));
    expect(await ui.css("#a", "color")).toBe("rgb(255, 0, 0)");
    expect(await ui.pseudo("#a", "::after", "backgroundColor")).toBe("rgb(255, 0, 0)");
  });

  it("painel: 16px de respiro e hidden esconde", async () => {
    await ui.mount(`<div class="tab-panel" id="p">A</div><div class="tab-panel" id="h" hidden>B</div>`);
    expect(await ui.css("#p", "paddingTop")).toBe("16px");
    expect(await ui.css("#h", "display")).toBe("none");
  });

  it("uma utility vence o componente (d-none)", async () => {
    await ui.mount(tabs(on("a") + tab("b"), "d-none"));
    expect(await ui.css("#list", "display")).toBe("none");
  });

  it("escala com o rem (html 24px => abas de 72px e indicador de 4.5px)", async () => {
    await ui.mount(tabs(on("a") + tab("b")), { fontSize: "24px" });
    expect((await ui.box("#a")).h).toBe(72);
    expect(parseFloat(await ui.pseudo("#a", "::after", "height"))).toBeCloseTo(4.5, 0);
  });
});