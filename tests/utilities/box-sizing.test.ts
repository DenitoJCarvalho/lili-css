import { describe, expect, it } from "vitest";
import { join } from "node:path";
import { read, src, stripComments } from "../support/helpers";
import { useBrowser } from "../support/browser";

// 100x50 com 10px de respiro e 5px de borda em cada lado
const box = (cls: string) =>
  `<div id="a" class="${cls}" style="width:100px;height:50px;padding:10px;border:5px solid">x</div>`;

describe("Utilitarios de box-sizing", () => {
  const ui = useBrowser();
  const sizing = () => ui.css("#a", "boxSizing");
  const size = async () => {
    const b = await ui.box("#a");
    return [b.w, b.h];
  };

  it("a lista do teste cobre todas as classes do arquivo", () => {
    const css = stripComments(read(join(src, "utilities", "box-sizing.css")));
    const inCss = [...css.matchAll(/^\.([\w-]+)\s*\{/gm)].map((m) => m[1]);
    expect(inCss.sort()).toEqual(["box-border", "box-content"]);
  });

  it("sem classe, o reset usa border-box: respiro e borda cabem no tamanho", async () => {
    await ui.mount(box(""));
    expect(await sizing()).toBe("border-box");
    expect(await size()).toEqual([100, 50]);
  });

  it("box-content: respiro e borda somam ao tamanho", async () => {
    await ui.mount(box("box-content"));
    expect(await sizing()).toBe("content-box");
    expect(await size()).toEqual([130, 80]);
  });

  it("box-border: volta ao border-box", async () => {
    await ui.mount(box("box-border"));
    expect(await sizing()).toBe("border-box");
    expect(await size()).toEqual([100, 50]);
  });

  it("nao passa para os filhos", async () => {
    await ui.mount(`<div class="box-content">${box("")}</div>`);
    expect(await sizing()).toBe("border-box");
  });

  it("nao afeta ::before e ::after", async () => {
    await ui.mount(`<style>#a::before,#a::after{content:""}</style>${box("box-content")}`);
    for (const p of ["::before", "::after"]) {
      expect(await ui.pseudo("#a", p, "boxSizing"), p).toBe("border-box");
    }
  });

  it.each(["card", "badge", "switch"])("box-content vence o componente %s", async (cls) => {
    await ui.mount(`<div id="a" class="${cls} box-content">x</div>`);
    expect(await sizing()).toBe("content-box");
  });
});