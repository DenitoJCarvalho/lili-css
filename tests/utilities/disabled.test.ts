import { describe, expect, it } from "vitest";
import { join } from "node:path";
import { read, src, stripComments } from "../support/helpers";
import { useBrowser } from "../support/browser";

interface Rule {
  name: string;
  props: string[];
  selector: string;
}

const css = stripComments(read(join(src, "utilities", "disabled.css")));
const rules: Rule[] = [...css.matchAll(/^(\.disabled\\:([\w-]+):disabled[^{]*)\{([^}]*)\}/gm)].map(([, selector, name, body]) => {
  const all = [...body.matchAll(/(?:^|;)\s*([\w-]+)\s*:/g)].map((m) => m[1]);
  return { name, props: all.filter((p) => !p.startsWith("--")), selector: selector.trim() };
});
const families = [...new Set(rules.map((r) => r.name.split("-")[0]))];

describe("Utilitario disabled:", () => {
  const ui = useBrowser();
  const opacity = (sel = "#a") => ui.css(sel, "opacity");

  it("o arquivo tem as familias anunciadas no cabecalho", () => {
    expect([...families].sort()).toEqual("shadow op cur ptr gscale sat bright contrast bc".split(" ").sort());
  });

  it("toda regra foi lida e vale para :disabled e para aria-disabled", () => {
    expect(rules.length).toBe(css.match(/\.disabled\\:[\w-]+:disabled/g)!.length);
    for (const r of rules) {
      expect(r.selector, r.name).toBe(`.disabled\\:${r.name}:disabled, .disabled\\:${r.name}[aria-disabled="true"]`);
    }
  });

  it.each(families)("%s-: habilitado nao muda nada; desabilitado fica igual a classe base", async (family) => {
    const list = rules.filter((r) => r.name.split("-")[0] === family);
    await ui.mount(
      `<button id="native" disabled>x</button><button id="aria" aria-disabled="true">x</button>` +
        `<button id="on">x</button><button id="base">x</button><button id="plain">x</button>`,
    );
    const errors = await ui.page.evaluate((items) => {
      const el = (id: string) => document.getElementById(id)!;
      const values = (id: string, ps: string[]) => {
        const c = getComputedStyle(el(id));
        return ps.map((p) => `${p}: ${c.getPropertyValue(p).trim()}`).join("; ");
      };
      const out: string[] = [];
      for (const { name, props } of items) {
        const cls = `disabled:${name}`;
        el("on").className = cls;
        el("base").className = name;
        // os desabilitados tem estilo proprio do navegador: a base precisa do mesmo atributo
        for (const id of ["native", "aria"]) {
          el("base").toggleAttribute("disabled", id === "native");
          el(id).className = name;
          const expected = values(id, props);
          el(id).className = cls;
          if (values(id, props) !== expected) out.push(`${cls} em #${id}: ${values(id, props)} != ${expected}`);
        }
        el("base").removeAttribute("disabled");
        el("on").className = cls;
        el("plain").className = "";
        if (values("on", props) !== values("plain", props)) out.push(`${cls} age habilitado: ${values("on", props)}`);
      }
      return out;
    }, list);
    expect(errors).toEqual([]);
  });

  it.each([
    ["button", `<button id="a" class="disabled:op-50" disabled>x</button>`],
    ["input", `<input id="a" class="disabled:op-50" disabled>`],
    ["select", `<select id="a" class="disabled:op-50" disabled></select>`],
    ["textarea", `<textarea id="a" class="disabled:op-50" disabled></textarea>`],
    ["fieldset", `<fieldset id="a" class="disabled:op-50" disabled></fieldset>`],
    ["button dentro de fieldset", `<fieldset disabled><button id="a" class="disabled:op-50">x</button></fieldset>`],
    ["link com aria-disabled", `<a id="a" class="disabled:op-50" aria-disabled="true" href="#">x</a>`],
  ])("vale em %s", async (_, html) => {
    await ui.mount(html);
    expect(await opacity()).toBe("0.5");
  });

  it.each([
    ["aria-disabled=false", `<a id="a" class="disabled:op-50" aria-disabled="false" href="#">x</a>`],
    ["div dentro de fieldset (nao e controle de formulario)", `<fieldset disabled><div id="a" class="disabled:op-50">x</div></fieldset>`],
  ])("nao vale em %s", async (_, html) => {
    await ui.mount(html);
    expect(await opacity()).toBe("1");
  });

  it("acompanha o atributo quando ele muda", async () => {
    await ui.mount(`<button id="a" class="disabled:op-50">x</button>`);
    for (const [disabled, expected] of [[true, "0.5"], [false, "1"]] as const) {
      await ui.page.$eval("#a", (e, d) => ((e as HTMLButtonElement).disabled = d), disabled);
      expect(await opacity()).toBe(expected);
    }
  });

  it("vence hover:, active: e focus:", async () => {
    await ui.mount(`<button id="a" class="hover:op-25 active:op-75 disabled:op-50" disabled style="width:80px">x</button>`);
    await ui.page.hover("#a", { force: true });
    expect(await opacity()).toBe("0.5");
    await ui.page.mouse.down();
    expect(await opacity()).toBe("0.5");
    await ui.page.mouse.up();
    // com aria-disabled o elemento ainda recebe foco
    await ui.mount(`<button id="a" class="focus:op-25 disabled:op-50" aria-disabled="true">x</button>`);
    await ui.page.focus("#a");
    expect(await opacity()).toBe("0.5");
  });

  it("disabled:ptr-none impede hover e active", async () => {
    await ui.mount(`<button id="a" class="hover:scale-95 active:op-50 disabled:ptr-none" disabled style="width:80px">x</button>`);
    const b = await ui.box("#a");
    await ui.page.mouse.move(b.x + b.w / 2, b.y + b.h / 2);
    await ui.page.mouse.down();
    expect(await opacity()).toBe("1");
    expect(await ui.css("#a", "scale")).toBe("none");
    await ui.page.mouse.up();
  });

  it("aria-disabled so descreve: o clique continua chegando", async () => {
    await ui.mount(`<button id="a" class="disabled:op-50" aria-disabled="true">x</button>`);
    await ui.page.$eval("#a", (e) => e.addEventListener("click", () => e.setAttribute("data-clicked", "")));
    await ui.page.click("#a", { force: true });
    expect(await ui.page.$eval("#a", (e) => e.hasAttribute("data-clicked"))).toBe(true);
  });

  it("combina familias e vence o componente (btn)", async () => {
    await ui.mount(`<button id="a" class="btn disabled:op-25 disabled:cur-default" disabled>x</button>`);
    expect(await opacity()).toBe("0.25");
    expect(await ui.css("#a", "cursor")).toBe("default");
  });
});