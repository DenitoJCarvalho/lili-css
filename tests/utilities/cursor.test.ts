import { describe, expect, it } from "vitest";
import { join } from "node:path";
import { dist, read, src, stripComments } from "../support/helpers";
import { useBrowser } from "../support/browser";

const cursors = [
  "auto", "default", "none", "help", "pointer", "progress", "wait", "crosshair", "text", "copy", "move",
  "not-allowed", "grab", "grabbing", "col-resize", "row-resize", "zoom-in", "zoom-out",
];
const pointer = ["auto", "none"];
const select = ["auto", "none", "text", "all"];

describe("Utilitarios de cursor, ponteiro e selecao", () => {
  const ui = useBrowser();
  const selected = () => ui.page.evaluate(() => getSelection()!.toString());
  const clearSelection = () => ui.page.evaluate(() => getSelection()!.removeAllRanges());
  /** conta os cliques que chegam em cada elemento com id */
  const listen = () =>
    ui.page.evaluate(() => {
      (window as any).clicks = [];
      document.querySelectorAll("button").forEach((b) => b.addEventListener("click", () => (window as any).clicks.push(b.id)));
    });
  const clicks = () => ui.page.evaluate(() => (window as any).clicks as string[]);
  const clickAt = async (sel: string) => {
    const b = await ui.box(sel);
    await ui.page.mouse.click(b.x + b.w / 2, b.y + b.h / 2);
  };

  it("a lista do teste cobre todas as classes do arquivo", () => {
    const css = stripComments(read(join(src, "utilities", "cursor.css")));
    const inCss = [...css.matchAll(/^\.([a-z]+-[\w-]+)\s*\{/gm)].map((m) => m[1]);
    const expected = [...cursors.map((c) => `cur-${c}`), ...pointer.map((p) => `ptr-${p}`), ...select.map((s) => `sel-${s}`)];
    expect(inCss.sort()).toEqual(expected.sort());
  });

  describe("cur-", () => {
    it.each(cursors)("cur-%s", async (name) => {
      await ui.mount(`<div id="a" class="cur-${name}">x</div>`);
      expect(await ui.css("#a", "cursor")).toBe(name);
    });

    it("qualquer outro cursor pela variavel, com a classe .cursor", async () => {
      await ui.mount(`<div id="a" class="cursor" style="--cursor: ew-resize">x</div>`);
      expect(await ui.css("#a", "cursor")).toBe("ew-resize");
    });

    it("o cursor e herdado pelos filhos", async () => {
      await ui.mount(`<div class="cur-wait"><span id="a">x</span></div>`);
      expect(await ui.css("#a", "cursor")).toBe("wait");
    });

    it("vence o cursor de um componente (toolbar-item)", async () => {
      await ui.mount(`<button id="a" class="toolbar-item cur-wait">x</button>`);
      expect(await ui.css("#a", "cursor")).toBe("wait");
    });
  });

  describe("ptr-", () => {
    it.each(pointer)("ptr-%s", async (value) => {
      await ui.mount(`<div id="a" class="ptr-${value}">x</div>`);
      expect(await ui.css("#a", "pointerEvents")).toBe(value);
    });

    it("ptr-none: o clique atravessa para o elemento de tras", async () => {
      await ui.mount(
        `<div style="position:relative;width:100px;height:100px">` +
          `<button id="back" style="position:absolute;inset:0">a</button>` +
          `<button id="front" class="ptr-none" style="position:absolute;inset:0">b</button></div>`,
      );
      await listen();
      await clickAt("#front");
      expect(await clicks()).toEqual(["back"]);
    });

    it("ptr-none desliga o hover, mas nao o foco por teclado", async () => {
      await ui.mount(`<button id="a" class="ptr-none hover:op-50">x</button>`);
      const b = await ui.box("#a");
      await ui.page.mouse.move(b.x + b.w / 2, b.y + b.h / 2);
      expect(await ui.css("#a", "opacity")).toBe("1");
      await ui.page.keyboard.press("Tab");
      expect(await ui.page.evaluate(() => document.activeElement?.id)).toBe("a");
    });

    it("um filho com ptr-auto volta a receber o clique", async () => {
      await ui.mount(`<div class="ptr-none"><button id="no">a</button> <button id="yes" class="ptr-auto">b</button></div>`);
      await listen();
      await clickAt("#no");
      await clickAt("#yes");
      expect(await clicks()).toEqual(["yes"]);
    });
  });

  describe("sel-", () => {
    it.each(select)("sel-%s", async (value) => {
      await ui.mount(`<div id="a" class="sel-${value}">x</div>`);
      expect(await ui.css("#a", "userSelect")).toBe(value);
    });

    it("sel-none impede selecionar com o mouse; sel-text permite", async () => {
      for (const [cls, expected] of [["sel-none", ""], ["sel-text", "palavra"]]) {
        await ui.mount(`<p id="a" class="${cls}" style="width:max-content">palavra</p>`);
        await clearSelection();
        const b = await ui.box("#a");
        await ui.page.mouse.click(b.x + b.w / 2, b.y + b.h / 2, { clickCount: 2 });
        expect((await selected()).trim(), cls).toBe(expected);
      }
    });

    it("sel-all seleciona tudo num clique", async () => {
      await ui.mount(`<p id="a" class="sel-all" style="width:max-content">um dois tres</p>`);
      await clearSelection();
      await clickAt("#a");
      expect((await selected()).trim()).toBe("um dois tres");
    });

    it("o dist leva o prefixo -webkit-user-select (Safari)", () => {
      for (const file of ["lili.css", "lili.min.css"]) {
        expect(read(join(dist, file)), file).toMatch(/-webkit-user-select:\s*var\(--user-select\)/);
      }
    });
  });

  it("as classes combinam no mesmo elemento", async () => {
    await ui.mount(`<div id="a" class="cur-grab ptr-none sel-none">x</div>`);
    expect(await ui.css("#a", "cursor")).toBe("grab");
    expect(await ui.css("#a", "pointerEvents")).toBe("none");
    expect(await ui.css("#a", "userSelect")).toBe("none");
  });
});