import { describe, expect, it } from "vitest";
import { useBrowser } from "../support/browser";

type RGB = [number, number, number];

const transparent = "rgba(0, 0, 0, 0)";

const S = (id = "s", extra = "") => `
  <input class="switch" id="${id}" type="checkbox" role="switch" aria-label="${id}" ${extra}>
`;

const field = (id: string, label: string, extra = "") => `
  <label class="switch-field" id="f-${id}">$
    {label}${S(id, extra)}
  </label>
`;

const wrap = (inner: string) => `
  <div style="padding:40px">
    <div style="width:300px">
      ${inner}
    </div>
  </div>
`;

describe("Componente Switch", () => {
  const ui = useBrowser();
  const away = () => ui.page.mouse.move(1270, 790);
  const layer = (id = "#s") => ui.pseudo(id, "::after", "backgroundColor");
  const thumb = async (id = "#s") => ({
    at: await ui.pseudo(id, "::before", "insetInlineStart"),
    size: await ui.pseudo(id, "::before", "width"),
  });
  const checked = (id = "s") => ui.page.evaluate((i) => (document.getElementById(i) as HTMLInputElement).checked, id);
  const tint = (color: string, pct: number) => ui.color(`color-mix(in oklab, ${color} ${pct}%, transparent)`);
  /** pixel a "dx" da esquerda do switch, no meio da altura */
  const at = async (dx: number): Promise<RGB> => {
    const b = await ui.box("#s");
    return ui.pixel(b.x + dx, b.y + b.h / 2);
  };

  it("trilha de 52x32, borda de 2px, cantos totalmente arredondados e sem aparencia nativa", async () => {
    await ui.mount(wrap(S()));
    expect(await ui.box("#s")).toMatchObject({ w: 52, h: 32 });
    expect(await ui.css("#s", "borderTopWidth")).toBe("2px");
    expect(await ui.css("#s", "borderTopLeftRadius")).toBe("16px");
    expect(await ui.css("#s", "appearance")).toBe("none");
    expect(await ui.css("#s", "cursor")).toBe("pointer");
  });

  it("desligado: bolinha de 16px no inicio; ligado: de 24px no fim, trilha na cor do tema", async () => {
    await ui.mount(wrap(S()));
    expect(await thumb()).toEqual({ at: "6px", size: "16px" });
    await ui.mount(wrap(S("s", "checked")));
    expect(await thumb()).toEqual({ at: "22px", size: "24px" });
    expect(await ui.css("#s", "backgroundColor")).toBe(await ui.color("var(--clr-primary)"));
    expect(await ui.css("#s", "borderTopColor")).toBe(await ui.color("var(--clr-primary)"));
    expect(await ui.pseudo("#s", "::before", "backgroundColor")).toBe(await ui.color("oklch(100% 0 0)"));
  });

  it.each([
    ["ltr", 16, 36],
    ["rtl", 36, 16],
  ] as const)("%s: a bolinha anda do inicio para o fim (pixel)", async (dir, off, on) => {
    await ui.mount(wrap(S()), { dir });
    await away();
    expect((await at(off))[0]).toBeLessThan((await at(on))[0]); // bolinha escura sobre trilha clara
    await ui.mount(wrap(S("s", "checked")), { dir });
    await away();
    expect((await at(on))[0]).toBeGreaterThan(245); // bolinha branca
    expect((await at(off))[0]).toBeLessThan(80); // trilha azul
  });

  it("clique e tecla espaco alternam", async () => {
    await ui.mount(wrap(S()));
    await ui.page.click("#s");
    expect(await checked()).toBe(true);
    await ui.page.keyboard.press("Space");
    expect(await checked()).toBe(false);
  });

  it("rotulo: 48px de altura, 16px de espaco, switch no fim e clicar no texto alterna", async () => {
    await ui.mount(wrap(field("s", "Notificacoes")));
    const f = await ui.box("#f-s");
    expect(f.h).toBe(48);
    expect(await ui.css("#f-s", "columnGap")).toBe("16px");
    expect(await ui.css("#f-s", "fontSize")).toBe("16px");
    expect((await ui.box("#s")).r).toBe(f.r);
    await ui.page.mouse.click(f.x + 8, f.y + f.h / 2);
    expect(await checked()).toBe(true);
  });

  it("camada de estado: 40px, transparente em repouso, centrada na bolinha", async () => {
    await ui.mount(wrap(S()));
    await away();
    expect(await ui.pseudo("#s", "::after", "width")).toBe("40px");
    expect(await layer()).toBe(transparent);
    expect(await ui.pseudo("#s", "::after", "insetInlineStart")).toBe("-6px"); // 6 + 16/2 - 20
  });

  it("hover (no switch ou no texto): cor do texto se desligado, do tema se ligado", async () => {
    await ui.mount(wrap(field("s", "Texto")));
    const f = await ui.box("#f-s");
    await ui.page.mouse.move(f.x + 8, f.y + f.h / 2);
    expect(await layer()).toBe(await tint("CanvasText", 8));
    await ui.mount(wrap(S("s", "checked")));
    await ui.hover("#s");
    expect(await layer()).toBe(await tint("var(--clr-primary)", 8));
  });

  it("pressionado: bolinha de 28px, centrada no mesmo lugar, e camada mais forte", async () => {
    await ui.mount(wrap(S()));
    await ui.pressing("#s", async () => {
      expect(await thumb()).toEqual({ at: "0px", size: "28px" });
      expect(await layer()).toBe(await tint("CanvasText", 10));
    });
    await ui.mount(wrap(field("s", "Texto", "checked")));
    await ui.pressing("#f-s", async () => {
      expect(await thumb()).toEqual({ at: "20px", size: "28px" });
      expect(await layer()).toBe(await tint("var(--clr-primary)", 10));
    });
  });

  it("foco por teclado: anel de 2px na camada, sem contorno na trilha", async () => {
    await ui.mount(wrap(S()));
    await ui.focusKey("#s");
    expect(await ui.pseudo("#s", "::after", "outlineStyle")).toBe("solid");
    expect(await ui.pseudo("#s", "::after", "outlineWidth")).toBe("2px");
    expect(await ui.css("#s", "outlineStyle")).toBe("none");
  });

  it("desabilitado: nao alterna, cursor not-allowed, nao cresce e o rotulo fica apagado", async () => {
    await ui.mount(wrap(field("s", "Off", "disabled") + field("o", "On")));
    expect(await ui.css("#s", "cursor")).toBe("not-allowed");
    expect(await ui.css("#f-s", "cursor")).toBe("not-allowed");
    expect(await ui.css("#f-s", "color")).not.toBe(await ui.css("#f-o", "color"));
    await ui.page.click("#s", { force: true });
    expect(await checked()).toBe(false);
    await ui.page.hover("#s", { force: true });
    await ui.page.mouse.down();
    expect(await thumb()).toEqual({ at: "6px", size: "16px" });
    await ui.page.mouse.up();
  });

  it.each([
    ["sozinho, desligado", S("s", "disabled")],
    ["sozinho, ligado", S("s", "disabled checked")],
    ["com rotulo, desligado", field("s", "A", "disabled")],
    ["com rotulo, ligado", field("s", "A", "disabled checked")],
  ])("desabilitado %s: sem camada de hover nem de pressionado", async (_, html) => {
    await ui.mount(wrap(html));
    await ui.page.hover("#s", { force: true });
    expect(await layer()).toBe(transparent);
    await ui.page.mouse.down();
    expect(await layer()).toBe(transparent);
    await ui.page.mouse.up();
  });

  it("--switch-accent troca a cor da trilha ligada", async () => {
    await ui.mount(wrap(S("s", 'checked style="--switch-accent: rgb(255, 0, 0)"')));
    expect(await ui.css("#s", "backgroundColor")).toBe("rgb(255, 0, 0)");
  });

  it("uma utility vence o componente (d-none no switch e no rotulo)", async () => {
    await ui.mount(wrap(S().replace('class="switch"', 'class="switch d-none"') + `<label class="switch-field d-none" id="f">A</label>`));
    expect(await ui.css("#s", "display")).toBe("none");
    expect(await ui.css("#f", "display")).toBe("none");
  });

  it("escala com o rem (html 24px => 78x48, bolinha de 36px, rotulo de 72px)", async () => {
    await ui.mount(wrap(field("s", "A", "checked")), { fontSize: "24px" });
    expect(await ui.box("#s")).toMatchObject({ w: 78, h: 48 });
    expect(await thumb()).toEqual({ at: "33px", size: "36px" });
    expect((await ui.box("#f-s")).h).toBe(72);
  });
});