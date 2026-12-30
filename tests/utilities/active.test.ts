import { describe, expect, it } from "vitest";
import { join } from "node:path";
import { read, src, stripComments } from "../support/helpers";
import { useBrowser } from "../support/browser";

interface Rule {
  name: string;
  /** propriedades que a regra aplica (ou a variavel, quando a regra so define a variavel) */
  props: string[];
}

const css = stripComments(read(join(src, "utilities", "active.css")));
const rules: Rule[] = [...css.matchAll(/\.active\\:([\w-]+):active\s*\{([^}]*)\}/g)].map(([, name, body]) => {
  const all = [...body.matchAll(/(?:^|;)\s*([\w-]+)\s*:/g)].map((m) => m[1]);
  const real = all.filter((p) => !p.startsWith("--"));
  return { name, props: real.length ? real : all };
});

const families = [...new Set(rules.map((r) => r.name.split("-")[0]))];

const box = (id: string, cls: string) =>
  `<div id="${id}" class="${cls}" style="inline-size:80px;block-size:40px">x</div>`;

describe("Utilitario active:", () => {
  const ui = useBrowser();

  /**
   * Troca a classe do #state por "prefixo + nome" e le as propriedades, junto com
   * as do #base (classe normal). Faz a familia inteira de uma vez, para segurar o
   * mouse so uma vez.
   */
  const readAll = (list: Rule[], prefix: string) =>
    ui.page.evaluate(
      ([items, pre]) => {
        const state = document.getElementById("state")!;
        const base = document.getElementById("base")!;
        const values = (el: Element, ps: string[]) => {
          const c = getComputedStyle(el);
          return ps.map((p) => `${p}: ${c.getPropertyValue(p).trim()}`).join("; ");
        };
        const out = items.map(({ name, props }) => {
          state.className = pre + name;
          base.className = name;
          return { name, state: values(state, props), base: values(base, props) };
        });
        // sem isso, uma base grande ou deslocada fica por cima do #state e bloqueia o mouse
        state.className = base.className = "";
        return out;
      },
      [list, prefix] as const,
    );

  it("o arquivo tem as familias anunciadas no cabecalho", () => {
    const expected = "shadow op tx ty rot scale ow ostyle oc oo bw bt bb bs be bstyle bc blur bright contrast gscale hue invert sat sepia dshadow";
    expect([...families].sort()).toEqual(expected.split(" ").sort());
  });

  it("toda regra do arquivo foi lida", () => {
    expect(rules.length).toBe(css.match(/\.active\\:/g)!.length);
  });

  it.each(families)("%s-: parado nao muda nada; pressionado fica igual a classe base", async (family) => {
    const list = rules.filter((r) => r.name.split("-")[0] === family);
    await ui.mount(box("state", "") + box("base", "") + box("plain", ""));
    // sem classe nenhuma: o que se espera enquanto ninguem pressiona
    const plain = await readAll(list, "nada-");
    const rest = await readAll(list, "active:");
    const pressed = await ui.pressing("#state", async () => {
      expect(await ui.page.evaluate(() => document.getElementById("state")!.matches(":active"))).toBe(true);
      return readAll(list, "active:");
    });

    const errors: string[] = [];
    list.forEach(({ name }, i) => {
      if (rest[i].state !== plain[i].state) errors.push(`active:${name} age parado: ${rest[i].state}`);
      if (pressed[i].state !== pressed[i].base) errors.push(`active:${name} pressionado: ${pressed[i].state} != ${pressed[i].base}`);
    });
    expect(errors).toEqual([]);
  });

  it("solta o clique e volta ao normal", async () => {
    await ui.mount(box("a", "active:op-50"));
    expect(await ui.pressing("#a", () => ui.css("#a", "opacity"))).toBe("0.5");
    expect(await ui.css("#a", "opacity")).toBe("1");
  });

  it("teclado: Espaco segurado num button tambem ativa (Enter nao, no Chromium)", async () => {
    await ui.mount(`<button id="b" class="active:op-50">ok</button>`);
    await ui.page.focus("#b");
    for (const [key, opacity] of [["Space", "0.5"], ["Enter", "1"]] as const) {
      await ui.page.keyboard.down(key);
      expect(await ui.css("#b", "opacity"), key).toBe(opacity);
      await ui.page.keyboard.up(key);
      expect(await ui.css("#b", "opacity")).toBe("1");
    }
  });

  it("vence hover: e focus:", async () => {
    await ui.mount(box("a", "hover:op-25 active:op-50"));
    await ui.hover("#a");
    expect(await ui.css("#a", "opacity")).toBe("0.25");
    expect(await ui.pressing("#a", () => ui.css("#a", "opacity"))).toBe("0.5");
    await ui.mount(`<button id="b" class="focus:op-25 active:op-50">ok</button>`);
    expect(await ui.pressing("#b", () => ui.css("#b", "opacity"))).toBe("0.5");
  });

  it("perde para disabled:", async () => {
    await ui.mount(`<button id="b" class="active:op-75 disabled:op-25" disabled style="inline-size:80px">ok</button>`);
    expect(await ui.pressing("#b", () => ui.css("#b", "opacity"))).toBe("0.25");
  });

  it("button desabilitado ainda entra em :active; disabled:ptr-none evita", async () => {
    await ui.mount(`<button id="b" class="active:op-50" disabled style="inline-size:80px">ok</button>`);
    expect(await ui.pressing("#b", () => ui.css("#b", "opacity"))).toBe("0.5");
    await ui.mount(`<button id="b" class="active:op-50 disabled:ptr-none" disabled style="inline-size:80px">ok</button>`);
    const b = await ui.box("#b");
    await ui.page.mouse.move(b.x + b.w / 2, b.y + b.h / 2);
    await ui.page.mouse.down();
    expect(await ui.css("#b", "opacity")).toBe("1");
    await ui.page.mouse.up();
  });

  it("combina familias no mesmo elemento", async () => {
    await ui.mount(box("a", "active:scale-95 active:bright-90 active:rot-45"));
    await ui.pressing("#a", async () => {
      expect(await ui.css("#a", "scale")).toBe("0.95");
      expect(await ui.css("#a", "filter")).toContain("brightness(0.9)");
      expect(await ui.css("#a", "rotate")).toBe("45deg");
    });
  });

  it("funciona sobre um componente (btn)", async () => {
    await ui.mount(`<button class="btn active:scale-95" id="b">Salvar</button>`);
    expect(await ui.pressing("#b", () => ui.css("#b", "scale"))).toBe("0.95");
  });
});