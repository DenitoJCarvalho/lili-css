import { beforeEach, describe, expect, it } from "vitest";
import { join } from "node:path";
import { read, src, stripComments } from "../support/helpers";
import { useBrowser } from "../support/browser";

const EASE_OUT_PRESET = "ease-out";
// nome, duracao, curva, repeticao, preenchimento
const presets = [
  ["spin", "1s", "linear", "infinite", "none"],
  ["ping", "1s", "cubic-bezier(0, 0, 0.2, 1)", "infinite", "none"],
  ["pulse", "2s", "cubic-bezier(0.4, 0, 0.6, 1)", "infinite", "none"],
  ["bounce", "1s", "ease", "infinite", "none"],
  ["fade-in", "0.3s", EASE_OUT_PRESET, "1", "both"],
  ["fade-out", "0.3s", EASE_OUT_PRESET, "1", "both"],
  ["slide-up", "0.3s", EASE_OUT_PRESET, "1", "both"],
  ["slide-down", "0.3s", EASE_OUT_PRESET, "1", "both"],
  ["zoom-in", "0.3s", EASE_OUT_PRESET, "1", "both"],
] as const;

const adjustments = [
  ...[150, 300, 500, 700, 1000, 2000, 3000].map((n) => [`anim-dur-${n}`, "animationDuration", `${n / 1000}s`]),
  ...[0, 150, 300, 500, 1000].map((n) => [`anim-delay-${n}`, "animationDelay", `${n / 1000}s`]),
  ["anim-ease-linear", "animationTimingFunction", "linear"],
  ["anim-ease-default", "animationTimingFunction", "ease"],
  ["anim-ease-in", "animationTimingFunction", "cubic-bezier(0.4, 0, 1, 1)"],
  ["anim-ease-out", "animationTimingFunction", "cubic-bezier(0, 0, 0.2, 1)"],
  ["anim-ease-in-out", "animationTimingFunction", "cubic-bezier(0.4, 0, 0.2, 1)"],
  ...["1", "2", "3", "infinite"].map((n) => [`anim-repeat-${n}`, "animationIterationCount", n]),
  ...["normal", "reverse", "alternate", "alternate-reverse"].map((n) => [`anim-dir-${n}`, "animationDirection", n]),
  ...["none", "forwards", "backwards", "both"].map((n) => [`anim-fill-${n}`, "animationFillMode", n]),
] as [string, string, string][];

const box = (cls: string, style = "") => `<div id="a" class="${cls}" style="width:40px;height:40px;${style}">x</div>`;

describe("Utilitarios de animacao", () => {
  const ui = useBrowser();
  // nao depende do sistema: com as animacoes desligadas no Windows o navegador pede movimento reduzido
  beforeEach(() => ui.page.emulateMedia({ reducedMotion: "no-preference" }));

  /** pausa a animacao no instante t (ms) e le opacidade e transform */
  const at = (t: number) =>
    ui.page.$eval(
      "#a",
      (el, time) => {
        const anim = el.getAnimations()[0];
        anim.pause();
        anim.currentTime = time;
        const c = getComputedStyle(el);
        const m = new DOMMatrixReadOnly(c.transform === "none" ? undefined : c.transform);
        return { opacity: Number(c.opacity), scale: m.a, y: m.f };
      },
      t,
    );
  const running = () => ui.page.$eval("#a", (el) => el.getAnimations().length);

  it("a lista do teste cobre todas as classes do arquivo", () => {
    const css = stripComments(read(join(src, "utilities", "animations.css")));
    const inCss = [...css.matchAll(/^\.(anim-[\w-]+)\s*\{/gm)].map((m) => m[1]);
    const expected = [...presets.map((p) => `anim-${p[0]}`), ...adjustments.map((a) => a[0])];
    expect(inCss.sort()).toEqual(expected.sort());
  });

  it.each(presets)("anim-%s: duracao %s, curva %s, repeticao %s, fill %s", async (name, dur, ease, count, fill) => {
    await ui.mount(box(`anim-${name}`));
    expect(await ui.css("#a", "animationName")).toBe(`lili-${name}`);
    expect(await ui.css("#a", "animationDuration")).toBe(dur);
    expect(await ui.css("#a", "animationTimingFunction")).toBe(ease);
    expect(await ui.css("#a", "animationIterationCount")).toBe(count);
    expect(await ui.css("#a", "animationFillMode")).toBe(fill);
    expect(await running(), "o @keyframes existe").toBe(1);
  });

  it.each(adjustments)("%s ajusta %s para %s, em qualquer ordem no HTML", async (cls, prop, value) => {
    for (const classes of [`anim-fade-in ${cls}`, `${cls} anim-fade-in`]) {
      await ui.mount(box(classes));
      expect(await ui.css("#a", prop), classes).toBe(value);
    }
  });

  it("ajustes sem preset nao animam", async () => {
    await ui.mount(box("anim-dur-500 anim-repeat-infinite"));
    expect(await ui.css("#a", "animationName")).toBe("none");
    expect(await running()).toBe(0);
  });

  it("spin: meia volta no meio do ciclo", async () => {
    await ui.mount(box("anim-spin"));
    expect((await at(500)).scale).toBeCloseTo(-1, 2);
  });

  it("ping: termina com o dobro do tamanho e invisivel", async () => {
    await ui.mount(box("anim-ping"));
    expect(await at(900)).toMatchObject({ scale: 2, opacity: 0 });
  });

  it("pulse: metade da opacidade no meio do ciclo", async () => {
    await ui.mount(box("anim-pulse"));
    expect((await at(1000)).opacity).toBeCloseTo(0.5, 2);
  });

  it("bounce: comeca 25% acima e toca o lugar no meio", async () => {
    await ui.mount(box("anim-bounce"));
    expect((await at(0)).y).toBeCloseTo(-10, 2);
    expect((await at(500)).y).toBeCloseTo(0, 2);
  });

  it.each([
    ["fade-in", { opacity: 0, y: 0, scale: 1 }, { opacity: 1, y: 0, scale: 1 }],
    ["fade-out", { opacity: 1, y: 0, scale: 1 }, { opacity: 0, y: 0, scale: 1 }],
    ["slide-up", { opacity: 0, y: 16, scale: 1 }, { opacity: 1, y: 0, scale: 1 }],
    ["slide-down", { opacity: 0, y: -16, scale: 1 }, { opacity: 1, y: 0, scale: 1 }],
    ["zoom-in", { opacity: 0, y: 0, scale: 0.95 }, { opacity: 1, y: 0, scale: 1 }],
  ])("%s: comeco e fim (o fim permanece)", async (name, from, to) => {
    await ui.mount(box(`anim-${name}`));
    expect(await at(0)).toEqual(from);
    expect(await at(300)).toEqual(to);
  });

  it("atraso: com fill both o elemento ja espera no estado inicial", async () => {
    await ui.mount(box("anim-fade-in anim-delay-1000"));
    expect((await at(500)).opacity).toBe(0);
  });

  it("animacao propria pela variavel --animation-name", async () => {
    await ui.mount(`<style>@keyframes minha { from { opacity: .2 } to { opacity: .2 } }</style>` + box("animation", "--animation-name: minha"));
    expect(await ui.css("#a", "animationName")).toBe("minha");
    expect((await at(0)).opacity).toBeCloseTo(0.2, 2);
  });

  it("as variaveis nao passam para os filhos", async () => {
    await ui.mount(`<div class="anim-spin"><div id="a" class="animation">x</div></div>`);
    expect(await ui.css("#a", "animationName")).toBe("none");
  });

  it.each([
    "anim-spin",
    "anim-fade-in anim-dur-3000 anim-delay-1000 anim-repeat-3",
  ])("movimento reduzido (%s): quase sem duracao, sem atraso e uma vez so", async (cls) => {
    await ui.page.emulateMedia({ reducedMotion: "reduce" });
    await ui.mount(box(cls));
    expect(parseFloat(await ui.css("#a", "animationDuration"))).toBeLessThan(0.001);
    expect(await ui.css("#a", "animationDelay")).toBe("0s");
    expect(await ui.css("#a", "animationIterationCount")).toBe("1");
  });
});