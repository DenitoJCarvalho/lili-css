import { describe, expect, it } from "vitest";
import { join } from "node:path";
import { listCss, read, src, stripComments } from "../support/helpers";
import { useBrowser } from "../support/browser";

const prefixes = ["focus-within", "group-focus-within", "focus", "focus-visible"] as const;
type Prefix = (typeof prefixes)[number];

interface Rule {
  name: string;
  /** propriedades que a regra aplica (ou a variavel, quando a regra so define a variavel) */
  props: string[];
}

const css = stripComments(read(join(src, "utilities", "focus.css")));

const rulesOf = (prefix: Prefix): Rule[] => {
  const selector =
    prefix === "group-focus-within"
      ? /\.group:focus-within\s+\.group-focus-within\\:([\w-]+)\s*\{([^}]*)\}/g
      : new RegExp(`\\.${prefix}\\\\:([\\w-]+):${prefix}\\s*\\{([^}]*)\\}`, "g");
  return [...css.matchAll(selector)].map(([, name, body]) => {
    const all = [...body.matchAll(/(?:^|;)\s*([\w-]+)\s*:/g)].map((m) => m[1]);
    const real = all.filter((p) => !p.startsWith("--"));
    return { name, props: real.length ? real : all };
  });
};

const rules = Object.fromEntries(prefixes.map((p) => [p, rulesOf(p)])) as Record<Prefix, Rule[]>;
const families = [...new Set(rules.focus.map((r) => r.name.split("-")[0]))];

const componentClasses = [
  ...new Set(
    listCss(join(src, "components")).flatMap((f) =>
      [...stripComments(read(f)).matchAll(/([^{};]+)\{/g)]
        .filter((m) => !m[1].trim().startsWith("@"))
        .flatMap((m) => [...m[1].matchAll(/\.([a-zA-Z][\w-]*)/g)].map((c) => c[1])),
    ),
  ),
].sort();

// sem estilo de outline/borda, o navegador computa a largura como 0.
// :where() tem especificidade zero: qualquer utilitario vence
const baseStyle = `<style>:where(#state, #base) { outline-style: solid; border-style: solid; inline-size: 80px; block-size: 40px }</style>`;

// como montar o #state e quem recebe o foco em cada prefixo
const scenes: Record<Prefix, { html: string; target: string }> = {
  "focus-within": { html: `<div id="state"><input id="t"></div>`, target: "#t" },
  "group-focus-within": { html: `<div class="group"><div id="state">x</div><input id="t"></div>`, target: "#t" },
  focus: { html: `<div id="state" tabindex="0">x</div>`, target: "#state" },
  "focus-visible": { html: `<div id="state" tabindex="0">x</div>`, target: "#state" },
};

describe("Utilitarios focus:", () => {
  const ui = useBrowser();
  const opacity = (sel = "#a") => ui.css(sel, "opacity");
  const tab = () => ui.page.keyboard.press("Tab");
  const blur = () => ui.page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());

  /** troca a classe do #state por "prefixo + nome" e le as propriedades, junto com as do #base */
  const readAll = (list: Rule[], prefix: string) =>
    ui.page.evaluate(
      ([items, pre]) => {
        const state = document.getElementById("state")!;
        const base = document.getElementById("base")!;
        const values = (el: Element, ps: string[]) => {
          const c = getComputedStyle(el);
          return ps.map((p) => `${p}: ${c.getPropertyValue(p).trim()}`).join("; ");
        };
        return items.map(({ name, props }) => {
          state.className = pre + name;
          base.className = name;
          return { name, state: values(state, props), base: values(base, props) };
        });
      },
      [list, prefix] as const,
    );

  it("o arquivo tem as familias anunciadas no cabecalho", () => {
    const expected = "shadow op scale ow ostyle oc oo bw bt bb bs be bstyle bc";
    expect([...families].sort()).toEqual(expected.split(" ").sort());
  });

  it.each(prefixes)("%s: tem as mesmas classes do focus:", (prefix) => {
    expect(rules[prefix].map((r) => r.name)).toEqual(rules.focus.map((r) => r.name));
  });

  it("toda regra do arquivo foi lida", () => {
    const total = prefixes.reduce((sum, p) => sum + rules[p].length, 0);
    expect(total).toBe(css.match(/\{/g)!.length);
  });

  describe.each(prefixes)("%s:", (prefix) => {
    it.each(families)("%s-: sem foco nao muda nada; com foco fica igual a classe base", async (family) => {
      const list = rules[prefix].filter((r) => r.name.split("-")[0] === family);
      const { html, target } = scenes[prefix];
      await ui.mount(`${baseStyle}${html}<div id="base">x</div>`);

      const plain = await readAll(list, "nada-");
      const rest = await readAll(list, `${prefix}:`);

      // foco por teclado, para valer tambem em focus-visible
      await ui.page.evaluate(() => (document.getElementById("state")!.className = ""));
      await tab();
      expect(await ui.page.evaluate((s) => document.querySelector(s) === document.activeElement, target)).toBe(true);
      const focused = await readAll(list, `${prefix}:`);

      const errors: string[] = [];
      list.forEach(({ name }, i) => {
        if (rest[i].state !== plain[i].state) errors.push(`${prefix}:${name} age sem foco: ${rest[i].state}`);
        if (focused[i].state !== focused[i].base) errors.push(`${prefix}:${name} com foco: ${focused[i].state} != ${focused[i].base}`);
      });
      expect(errors).toEqual([]);
    });
  });

  it("mouse ativa focus:, mas nao focus-visible: em um button", async () => {
    await ui.mount(`<button id="a" class="focus:op-50 focus-visible:scale-95">ok</button>`);
    await ui.page.click("#a");
    expect(await opacity()).toBe("0.5");
    expect(await ui.css("#a", "scale")).toBe("none");
    await blur();
    expect(await opacity()).toBe("1");
  });

  it("precedencia: focus-within < focus < focus-visible", async () => {
    const cls = "focus-within:op-25 focus:op-50 focus-visible:op-75";
    await ui.mount(`<button id="a" class="${cls}">ok</button>`);
    await ui.page.click("#a");
    expect(await opacity()).toBe("0.5");
    await ui.mount(`<button id="a" class="${cls}">ok</button>`);
    await tab();
    expect(await opacity()).toBe("0.75");
    await ui.mount(`<div id="a" class="${cls}"><input></div>`);
    await tab();
    expect(await opacity()).toBe("0.25");
  });

  it("focus: vence hover:", async () => {
    await ui.mount(`<button id="a" class="hover:op-25 focus:op-50">ok</button>`);
    await ui.hover("#a");
    expect(await opacity()).toBe("0.25");
    await ui.page.focus("#a");
    expect(await opacity()).toBe("0.5");
  });

  it("group-focus-within: so reage ao foco dentro do .group", async () => {
    await ui.mount(
      `<input id="fora"><div class="group"><input id="dentro"><span id="a" class="group-focus-within:op-50">x</span></div>`,
    );
    await ui.page.focus("#fora");
    expect(await opacity()).toBe("1");
    await ui.page.focus("#dentro");
    expect(await opacity()).toBe("0.5");
  });

  it("anel de foco do exemplo do cabecalho aparece so no teclado", async () => {
    await ui.mount(`<button id="a" class="focus-visible:ow-2 focus-visible:oc-primary focus-visible:oo-2">ok</button>`);
    await ui.page.click("#a");
    expect(await ui.css("#a", "outline-style")).toBe("none");
    await ui.mount(`<button id="a" class="focus-visible:ow-2 focus-visible:oc-primary focus-visible:oo-2">ok</button>`);
    await tab();
    expect(await ui.css("#a", "outline-width")).toBe("2px");
    expect(await ui.css("#a", "outline-offset")).toBe("2px");
    expect(await ui.css("#a", "outline-color")).toBe(await ui.color("var(--clr-primary)"));
  });

  it("focus:ow- troca so a largura e nao apaga o outline sem foco", async () => {
    await ui.mount(`<button id="a" style="outline-style:solid;outline-color:red" class="ow-1 focus:ow-4">ok</button>`);
    const width = () => ui.css("#a", "outline-width");
    const before = await width();
    await ui.page.focus("#a");
    expect(await width()).not.toBe(before);
    expect(await ui.css("#a", "outline-color")).toBe("rgb(255, 0, 0)");
    await blur();
    expect(await width()).toBe(before);
  });

  it("oc- vence o anel branco da toolbar vibrante", async () => {
    await ui.mount(`<div class="toolbar toolbar-vibrant"><button id="a" class="toolbar-item focus-visible:oc-danger">ok</button></div>`);
    await tab();
    expect(await ui.css("#a", "outline-color")).toBe(await ui.color("var(--clr-danger)"));
  });

  it.each([
    ["focus-visible:ow-4", "outline-width"],
    ["focus-visible:op-50", "opacity"],
    ["focus-visible:scale-95", "scale"],
    ["focus-visible:oo-4", "outline-offset"],
    ["focus-visible:oc-danger", "outline-color"],
  ])("%s vence qualquer classe de componente", async (cls, prop) => {
    await ui.mount(`<button id="a" class="${cls}">ok</button>`);
    await tab();
    const expected = await ui.css("#a", prop);
    const result = await ui.page.evaluate(
      ({ classes, cls, prop, expected }) => {
        const el = document.getElementById("a")!;
        const ignored: string[] = [];
        let tested = 0;
        for (const c of classes) {
          el.blur();
          el.className = `${c} ${cls}`;
          el.focus();
          if (!el.matches(":focus-visible")) continue; // o componente esconde o elemento
          tested++;
          if (getComputedStyle(el).getPropertyValue(prop) !== expected) ignored.push(c);
        }
        return { ignored, tested };
      },
      { classes: componentClasses, cls, prop, expected },
    );
    expect(result.tested).toBeGreaterThan(100);
    expect(result.ignored).toEqual([]);
  });
});