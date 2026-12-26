import { describe, expect, it } from "vitest";
import { useBrowser } from "../support/browser";

type RGB = [number, number, number];

const AZUL: RGB = [21, 93, 251];
const TRILHA: RGB = [198, 220, 255];
const BRANCO: RGB = [255, 255, 255];
const ROSA: RGB = [255, 105, 180];

// largura de 300px e bolinha de 20px: o centro dela fica em 10 + 280 * valor / 100
const wrap = (inner: string) => `
  <div style="padding:60px">
    <div style="width:300px">
      ${inner}
    </div>
  </div>
  `;

const input = (value: number, extra = "", id = "s") =>`
  <input class="slider" id="${id}" type="range" value="${value}" aria-label="${id}" ${extra}>`
  ;

const field = (value: number, extra = "", cls = "", style = "") =>`
  <div class="slider-field ${cls}" id="f" style="--slider-pct:${value};${style}">
    ${input(value, extra)}
  </div>
`;

const range = (from: number, to: number, extra = "") =>`
  <div class="slider-range" id="f" style="--slider-from:${from};--slider-to:${to}">
    ${input(from, extra, "a")}${input(to, extra, "b")}
  </div>
`;

describe("Componente Slider", () => {
  const ui = useBrowser();
  const away = () => ui.page.mouse.move(1270, 790);

  /** pixel a "dx" da esquerda do #f, na altura da trilha (+ dy) */
  const at = async (dx: number, dy = 0): Promise<RGB> => {
    const b = await ui.box("#f");
    return ui.pixel(b.x + dx, b.y + b.h / 2 + dy);
  };
  const expectColor = (got: RGB, want: RGB) =>
    got.forEach((v, i) => expect(Math.abs(v - want[i]), `rgb(${got}) != rgb(${want})`).toBeLessThanOrEqual(4));
  /** pixel do halo, 15px acima do centro da bolinha (ela anima em 100ms) */
  const halo = async () => {
    await ui.page.waitForTimeout(200);
    return at(150, -15);
  };
  const value = (id = "#s") => ui.page.$eval(id, (e) => Number((e as HTMLInputElement).value));

  it("input ocupa a largura toda, com 40px de altura e sem aparencia nativa", async () => {
    await ui.mount(wrap(field(50)));
    expect(await ui.box("#s")).toMatchObject({ w: 300, h: 40 });
    expect(await ui.css("#s", "appearance")).toBe("none");
    expect(await ui.css("#s", "cursor")).toBe("pointer");
    expect(await ui.css("#f", "--slider-thumb")).toBe("20px");
  });

  it("preenchido ate a bolinha e vazio depois dela (pixel)", async () => {
    await ui.mount(wrap(field(50)));
    expectColor(await at(60), AZUL);
    expectColor(await at(150), AZUL); // bolinha
    expectColor(await at(150, -8), AZUL); // a bolinha tem 20px de diametro
    expectColor(await at(150, -13), BRANCO);
    expectColor(await at(240), TRILHA);
    expectColor(await at(60, -6), BRANCO); // a trilha tem 4px
  });

  it("extremos 0 e 100: a bolinha encosta nas pontas sem sair do campo", async () => {
    await ui.mount(wrap(field(0)));
    expectColor(await at(10, -8), AZUL);
    expectColor(await at(150), TRILHA);
    await ui.mount(wrap(field(100)));
    expectColor(await at(290, -8), AZUL);
    expectColor(await at(150), AZUL);
  });

  it("RTL: preenchimento vem da direita", async () => {
    await ui.mount(wrap(field(25)), { dir: "rtl" });
    expectColor(await at(265), AZUL);
    expectColor(await at(120), TRILHA);
    expectColor(await at(35), TRILHA);
  });

  it("hover, foco por teclado e pressionado desenham o halo", async () => {
    await ui.mount(wrap(field(50)));
    await away();
    expectColor(await halo(), BRANCO);
    await ui.hover("#s");
    const hover = await halo();
    expect(hover[0]).toBeLessThan(250);
    expect(hover[0]).toBeGreaterThan(234);
    const pressed = await ui.pressing("#s", halo);
    expect(pressed[0]).toBeLessThan(hover[0]);
    await ui.mount(wrap(field(50)));
    await away();
    await ui.focusKey("#s");
    expect((await halo())[0]).toBeLessThan(hover[0]);
  });

  it("desabilitado: cinza, sem halo e cursor not-allowed", async () => {
    await ui.mount(wrap(field(50, "disabled")));
    expect(await ui.css("#s", "cursor")).toBe("not-allowed");
    const cheio = await at(60);
    expect(Math.abs(cheio[0] - cheio[2])).toBeLessThanOrEqual(4);
    expect(cheio[0]).toBeLessThan(200);
    expect((await at(240))[0]).toBeGreaterThan(cheio[0]);
    await ui.hover("#s");
    expectColor(await halo(), BRANCO);
  });

  it("--slider-accent troca a cor do preenchimento, da bolinha e do rotulo", async () => {
    await ui.mount(wrap(field(50, "", "", "--slider-accent:hotpink") ));
    expectColor(await at(60), ROSA);
    expectColor(await at(150, -8), ROSA);
  });

  it("teclado: setas, Home e End mudam o valor", async () => {
    await ui.mount(wrap(field(50)));
    await ui.page.focus("#s");
    await ui.page.keyboard.press("ArrowRight");
    expect(await value()).toBe(51);
    await ui.page.keyboard.press("ArrowLeft");
    await ui.page.keyboard.press("ArrowLeft");
    expect(await value()).toBe(49);
    await ui.page.keyboard.press("End");
    expect(await value()).toBe(100);
    await ui.page.keyboard.press("Home");
    expect(await value()).toBe(0);
  });

  describe("discreto", () => {
    /** centros (em px, a partir da esquerda) dos ticks no trecho vazio da trilha */
    const ticks = async () => {
      const b = await ui.box("#f");
      const png = await ui.page.screenshot({ clip: { x: b.x, y: b.y + 20, width: b.w, height: 1 } });
      return ui.page.evaluate(async (b64) => {
        const img = new Image();
        img.src = `data:image/png;base64,${b64}`;
        await img.decode();
        const c = document.createElement("canvas");
        c.width = img.width;
        const g = c.getContext("2d")!;
        g.drawImage(img, 0, 0);
        const d = g.getImageData(0, 0, img.width, 1).data;
        const runs: number[][] = [];
        for (let x = 22; x < img.width; x++) {
          if (d[x * 4] >= 180) continue;
          const last = runs.at(-1);
          if (last && x - last.at(-1)! === 1) last.push(x);
          else runs.push([x]);
        }
        return runs.map((r) => (r[0] + r.at(-1)! + 1) / 2);
      }, png.toString("base64"));
    };

    it.each([2, 4, 10])("%i passos: um tick em cada posicao da bolinha", async (n) => {
      await ui.mount(wrap(field(0, `max="${n}"`, "slider-discrete", `--slider-steps:${n}`)));
      const got = await ticks();
      // o tick do zero fica embaixo da bolinha
      const want = Array.from({ length: n }, (_, k) => 10 + ((k + 1) * 280) / n);
      expect(got).toHaveLength(n);
      got.forEach((x, i) => expect(Math.abs(x - want[i]), `ticks ${got} != ${want}`).toBeLessThanOrEqual(1));
    });

    it("RTL: preenchimento vem da direita", async () => {
      await ui.mount(wrap(field(25, "", "slider-discrete", "--slider-steps:4")), { dir: "rtl" });
      expectColor(await at(265), AZUL);
      expectColor(await at(120), TRILHA);
      expectColor(await at(35), TRILHA);
    });
  });

  describe("rotulo com o valor", () => {
    const labeled = (v: number) =>
      wrap(`<div class="slider-field" id="f" style="--slider-pct:${v}">${input(v)}<output class="slider-value">${v}</output></div>`);
    const opacity = () => ui.css(".slider-value", "opacity");

    it("escondido ate o hover", async () => {
      await ui.mount(labeled(25));
      await away();
      expect(await opacity()).toBe("0");
      await ui.hover("#s");
      expect(await opacity()).toBe("1");
    });

    it("aparece com o foco por teclado", async () => {
      await ui.mount(labeled(25));
      await away();
      await ui.focusKey("#s");
      expect(await opacity()).toBe("1");
    });

    it.each([
      ["ltr", 80],
      ["rtl", 220],
    ] as const)("%s: centrado sobre a bolinha, acima do campo", async (dir, center) => {
      await ui.mount(labeled(25), { dir });
      const f = await ui.box("#f");
      const l = await ui.box(".slider-value");
      expect(l.x + l.w / 2 - f.x).toBeCloseTo(center, 0);
      expect(l.b).toBeCloseTo(f.y, 0);
    });
  });

  describe("duas bolinhas (range)", () => {
    it("banda somente entre as bolinhas (pixel)", async () => {
      await ui.mount(wrap(range(20, 80)));
      expectColor(await at(30), TRILHA);
      expectColor(await at(66, -8), AZUL);
      expectColor(await at(150), AZUL);
      expectColor(await at(234, -8), AZUL);
      expectColor(await at(270), TRILHA);
    });

    it("RTL: a banda e espelhada", async () => {
      await ui.mount(wrap(range(10, 40)), { dir: "rtl" });
      expectColor(await at(220), AZUL);
      expectColor(await at(80), TRILHA);
    });

    it("cada bolinha arrasta com o mouse, sem mexer na outra", async () => {
      await ui.mount(wrap(range(20, 80)));
      const b = await ui.box("#f");
      const y = b.y + 20;
      for (const [start, end] of [[66, 122], [234, 178]]) {
        await ui.page.mouse.move(b.x + start, y);
        await ui.page.mouse.down();
        await ui.page.mouse.move(b.x + end, y, { steps: 5 });
        await ui.page.mouse.up();
      }
      expect(await value("#a")).toBe(40);
      expect(await value("#b")).toBe(60);
    });

    it("desabilitado: banda e trilha ficam cinza", async () => {
      await ui.mount(wrap(range(20, 80, "disabled")));
      const banda = await at(150);
      const trilha = await at(30);
      expect(Math.abs(banda[0] - banda[2])).toBeLessThanOrEqual(4);
      expect(Math.abs(trilha[0] - trilha[2])).toBeLessThanOrEqual(4);
      expect(trilha[0]).toBeGreaterThan(banda[0]);
    });
  });

  it("uma utility vence o componente (d-none)", async () => {
    await ui.mount(wrap(`<div class="slider-field d-none" id="f">${input(50)}</div>`));
    expect(await ui.css("#f", "display")).toBe("none");
  });

  it("escala com o rem: bolinha de 30px e input de 60px com o html em 24px", async () => {
    await ui.mount(wrap(field(0)), { fontSize: "24px" });
    expect(await ui.css("#f", "--slider-thumb")).toBe("30px");
    expect((await ui.box("#s")).h).toBe(60);
    expectColor(await at(15, -13), AZUL);
    expectColor(await at(28), AZUL);
  });
});