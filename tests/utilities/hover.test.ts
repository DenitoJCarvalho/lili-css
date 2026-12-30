import { describe, expect, it } from "vitest";
import { join } from "node:path";
import { listCss, read, src, stripComments } from "../support/helpers";
import { useBrowser } from "../support/browser";

const prefixes = ["hover", "group-hover"] as const;
type Prefix = (typeof prefixes)[number];

interface Rule {
  name: string;
  /** propriedades que a regra aplica (ou a variavel, quando a regra so define a variavel) */
  props: string[];
}

const css = stripComments(read(join(src, "utilities", "hover.css")));

const rulesOf = (prefix: Prefix): Rule[] => {
  const selector =
    prefix === "group-hover"
      ? /\.group:hover\s+\.group-hover\\:([\w-]+)\s*\{([^}]*)\}/g
      : /\.hover\\:([\w-]+):hover\s*\{([^}]*)\}/g;
  return [...css.matchAll(selector)].map(([, name, body]) => {
    const all = [...body.matchAll(/(?:^|;)\s*([\w-]+)\s*:/g)].map((m) => m[1]);
    const real = all.filter((p) => !p.startsWith("--"));
    return { name, props: real.length ? real : all };
  });
};

const rules = Object.fromEntries(prefixes.map((p) => [p, rulesOf(p)])) as Record<Prefix, Rule[]>;
const families = [...new Set(rules.hover.map((r) => r.name.split("-")[0]))];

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
const baseStyle = `<style>:where(#state, #base, #h) { outline-style: solid; border-style: solid; inline-size: 80px; block-size: 40px }</style>`;

// como montar o #state e onde o mouse fica em cada prefixo
const scenes: Record<Prefix, { html: string; target: string }> = {
  hover: { html: `<div id="state"></div>`, target: "#state" },
  // o mouse fica em um irmao: o proprio #state nao esta em hover
  "group-hover": { html: `<div class="group"><div id="h"></div><div id="state"></div></div>`, target: "#h" },
};

describe("Utilitarios hover:", () => {
  const ui = useBrowser();
  const opacity = (sel = "#a") => ui.css(sel, "opacity");
  const away = () => ui.page.mouse.move(1000, 700);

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
        const out = items.map(({ name, props }) => {
          state.className = pre + name;
          base.className = name;
          return { name, state: values(state, props), base: values(base, props) };
        });
        // sem isso, uma base grande ou deslocada fica por cima e bloqueia o mouse
        state.className = base.className = "";
        return out;
      },
      [list, prefix] as const,
    );

  it("o arquivo tem as familias anunciadas no cabecalho", () => {
    const expected =
      "shadow op tx ty rot scale ow ostyle oc oo bw bt bb bs be bstyle bc rd rdt rdb rds rde " +
      "blur bright contrast gscale hue invert sat sepia dshadow bdf";
    expect([...families].sort()).toEqual(expected.split(" ").sort());
  });

  it("hover: e group-hover: tem as mesmas classes", () => {
    expect(rules["group-hover"].map((r) => r.name)).toEqual(rules.hover.map((r) => r.name));
  });

  it("toda regra do arquivo foi lida e fica dentro de @media (hover: hover)", () => {
    const media = css.match(/@media \(hover: hover\)\s*\{/g)!.length;
    expect(rules.hover.length + rules["group-hover"].length + media).toBe(css.match(/\{/g)!.length);
    expect(css.indexOf("{")).toBe(css.indexOf("@media (hover: hover)") + "@media (hover: hover) ".length);
  });

  describe.each(prefixes)("%s:", (prefix) => {
    it.each(families)("%s-: sem mouse nao muda nada; com mouse fica igual a classe base", async (family) => {
      const list = rules[prefix].filter((r) => r.name.split("-")[0] === family);
      const { html, target } = scenes[prefix];
      await ui.mount(`${baseStyle}${html}<div id="base"></div>`);

      // o mount deixa o mouse em (0,0), que e em cima do #state
      await away();
      const plain = await readAll(list, "nada-");
      const rest = await readAll(list, `${prefix}:`);
      await ui.hover(target);
      expect(await ui.page.evaluate((s) => document.querySelector(s)!.matches(":hover"), target)).toBe(true);
      const hovered = await readAll(list, `${prefix}:`);

      const errors: string[] = [];
      list.forEach(({ name }, i) => {
        if (rest[i].state !== plain[i].state) errors.push(`${prefix}:${name} age sem mouse: ${rest[i].state}`);
        if (hovered[i].state !== hovered[i].base) errors.push(`${prefix}:${name} com mouse: ${hovered[i].state} != ${hovered[i].base}`);
      });
      expect(errors).toEqual([]);
    });
  });

  it("tira o mouse e volta ao normal", async () => {
    await ui.mount(`<button id="a" class="hover:op-50">ok</button>`);
    await ui.hover("#a");
    expect(await opacity()).toBe("0.5");
    await away();
    expect(await opacity()).toBe("1");
  });

  it("hover: vence a classe normal, em qualquer ordem no HTML", async () => {
    for (const cls of ["op-75 hover:op-25", "hover:op-25 op-75"]) {
      await ui.mount(`<button id="a" class="${cls}">ok</button>`);
      await away();
      expect(await opacity()).toBe("0.75");
      await ui.hover("#a");
      expect(await opacity(), cls).toBe("0.25");
    }
  });

  it("group-hover: vence hover:", async () => {
    await ui.mount(`<div class="group"><button id="a" class="group-hover:op-25 hover:op-50">ok</button></div>`);
    await ui.hover("#a");
    expect(await opacity()).toBe("0.25");
  });

  it("group-hover: so reage ao mouse no .group", async () => {
    await ui.mount(
      `<div id="fora" style="height:40px"></div><div class="group"><div id="dentro" style="height:40px"></div><p id="a" class="group-hover:op-50">x</p></div>`,
    );
    await ui.hover("#fora");
    expect(await opacity()).toBe("1");
    await ui.hover("#dentro");
    expect(await opacity()).toBe("0.5");
  });

  it("em tela de toque (hover: none) as classes nao valem", async () => {
    const context = await ui.page.context().browser()!.newContext({ hasTouch: true, isMobile: true });
    try {
      const page = await context.newPage();
      await page.goto(ui.page.url());
      await page.evaluate(() => {
        document.body.innerHTML = `<div class="group"><button id="a" class="hover:op-50 group-hover:scale-50">ok</button></div>`;
      });
      expect(await page.evaluate(() => matchMedia("(hover: none)").matches)).toBe(true);
      await page.tap("#a");
      const style = await page.$eval("#a", (el) => [getComputedStyle(el).opacity, getComputedStyle(el).scale]);
      expect(style).toEqual(["1", "none"]);
    } finally {
      await context.close();
    }
  });

  it("fora do hover o componente mantem o proprio estilo", async () => {
    await ui.mount(`<div id="a" class="card hover:shadow-2xl">x</div><div id="b" class="card">x</div>`);
    await away();
    expect(await ui.css("#a", "box-shadow")).toBe(await ui.css("#b", "box-shadow"));
    await ui.hover("#a");
    expect(await ui.css("#a", "box-shadow")).toContain("25px 50px -12px");
  });

  it.each([
    ["shadow-2xl", "box-shadow"],
    ["op-50", "opacity"],
    ["scale-105", "scale"],
    ["tx-1", "translate"],
    ["rd-0", "border-radius"],
    ["bc-danger", "border-top-color"],
    ["bright-150", "filter"],
  ])("hover:%s vence qualquer classe de componente", async (name, prop) => {
    await ui.mount(
      `<button id="a" style="inline-size:200px;block-size:100px;position:fixed;top:200px;left:200px">ok</button><div id="base" class="${name}" style="border-style:solid"></div>`,
    );
    const expected = await ui.css("#base", prop);
    expect(rules.hover.map((r) => r.name)).toContain(name);
    await ui.page.mouse.move(300, 250);
    const ignored = await ui.page.evaluate(
      ({ classes, name, prop, expected }) => {
        const el = document.getElementById("a")!;
        return classes.filter((c) => {
          el.className = `${c} hover:${name}`;
          return el.matches(":hover") && getComputedStyle(el).getPropertyValue(prop) !== expected;
        });
      },
      { classes: componentClasses, name, prop, expected },
    );
    expect(ignored).toEqual([]);
  });
});