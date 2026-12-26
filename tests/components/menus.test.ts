import { describe, expect, it } from "vitest";
import { useBrowser } from "../support/browser";

const transparent = "rgba(0, 0, 0, 0)";
const ICON = '<svg class="menu-icon" id="ic" viewBox="0 0 24 24"><path d="M0 0h24v24H0z"/></svg>';
const mi = (id: string, label: string, extra = "", tag = "button") => `
  <${tag} class="menu-item" id="${id}" role="menuitem" ${tag === "a" 
    ? 'href="#"'
    : 'type="button"'
  } ${extra}>${label}</${tag}>`;

/** menu visual (sem popover), dentro de um bloco com folga para o mouse nao cair em cima */
const box = (inner: string, cls = "", style = "") => `
  <div style="padding:40px">
    <div class="menu ${cls}" id="m" role="menu" style="${style}">${inner}</div>
  </div>`;
/** menu popover preso a um botao, que fica no meio da tela */
const pop = (cls = "", inner = "", btnStyle = "position:absolute;left:400px;top:300px") => `
  <button id="o" type="button" popovertarget="m" aria-haspopup="menu" style="${btnStyle}">
    Acoes
  </button>
  <div id="m" class="menu ${cls}" popover role="menu">
    ${inner || mi("a", "Editar") + mi("b", "Copiar")}
  </div>
`;

describe("Componente Menus", () => {
  const ui = useBrowser();
  const layer = (id: string) => ui.pseudo(id, "::after", "backgroundColor");
  const open = async () => {
    await ui.page.click("#o");
    await ui.page.waitForTimeout(80);
  };

  it("caixa: coluna com raio de 4px, padding de 8px em cima e embaixo, sombra e fundo suave", async () => {
    await ui.mount(box(mi("a", "Editar")));
    expect(await ui.css("#m", "display")).toBe("flex");
    expect(await ui.css("#m", "flexDirection")).toBe("column");
    expect(await ui.css("#m", "borderTopLeftRadius")).toBe("4px");
    expect(await ui.css("#m", "paddingTop")).toBe("8px");
    expect(await ui.css("#m", "paddingBottom")).toBe("8px");
    expect(await ui.css("#m", "paddingLeft")).toBe("0px");
    expect(await ui.css("#m", "boxShadow")).not.toBe("none");
    expect(await ui.css("#m", "backgroundColor")).not.toBe(transparent);
  });

  it("largura: minimo de 112px e maximo de 280px", async () => {
    await ui.mount(`<div style="padding:40px"><div style="display:inline-block"><div class="menu" id="m">${mi("a", "Oi")}</div></div></div>`);
    expect((await ui.box("#m")).w).toBe(112);
    await ui.mount(`<div style="padding:40px"><div style="display:inline-block"><div class="menu" id="m">${mi("a", "texto bem comprido ".repeat(12))}</div></div></div>`);
    expect((await ui.box("#m")).w).toBe(280);
  });

  it("item: 48px de altura, largura toda, padding de 12px, fonte de 14px peso 500", async () => {
    await ui.mount(box(mi("a", "Editar")));
    const m = await ui.box("#m");
    expect(await ui.box("#a")).toMatchObject({ h: 48, w: m.w });
    expect(await ui.css("#a", "paddingLeft")).toBe("12px");
    expect(await ui.css("#a", "fontSize")).toBe("14px");
    expect(await ui.css("#a", "fontWeight")).toBe("500");
    expect(await ui.css("#a", "textAlign")).toMatch(/start|left/);
  });

  it("menu com 3 itens tem 3x48 + 16px de padding", async () => {
    await ui.mount(box(mi("a", "A") + mi("b", "B") + mi("c", "C")));
    expect((await ui.box("#m")).h).toBe(3 * 48 + 16);
  });

  it("item com icone de 24px, 12px de espaco e atalho empurrado para o fim", async () => {
    await ui.mount(box(`<button class="menu-item" id="a" role="menuitem">${ICON}Editar<span class="menu-shortcut" id="sc">Ctrl+E</span></button>`, "", "width:240px"));
    expect(await ui.box("#ic")).toMatchObject({ w: 24, h: 24 });
    expect(await ui.css("#a", "columnGap")).toBe("12px");
    expect((await ui.box("#sc")).r).toBeCloseTo((await ui.box("#a")).r - 12, 0);
  });

  it("visto (menu-check): escondido sem selecao e visivel com aria-checked ou aria-selected", async () => {
    const chk = (id: string, attrs = "") => `<button class="menu-item" id="${id}" role="menuitemcheckbox" ${attrs}>Grade<span class="menu-check" id="${id}c">&check;</span></button>`;
    await ui.mount(box(chk("a") + chk("b", 'aria-checked="true"') + chk("c", 'aria-selected="true"') + chk("d", 'aria-checked="false"')));
    expect(await ui.css("#ac", "visibility")).toBe("hidden");
    expect(await ui.css("#bc", "visibility")).toBe("visible");
    expect(await ui.css("#cc", "visibility")).toBe("visible");
    expect(await ui.css("#dc", "visibility")).toBe("hidden");
    expect(await ui.css("#bc", "color")).toBe(await ui.color("var(--clr-primary)"));
  });

  it("selecionado: fundo de 14% da cor do tema", async () => {
    await ui.mount(box(mi("a", "A", 'aria-checked="true"') + mi("b", "B", 'aria-selected="true"') + mi("c", "C")));
    const bg = await ui.color("color-mix(in oklab, var(--clr-primary) 14%, transparent)");
    expect(await ui.css("#a", "backgroundColor")).toBe(bg);
    expect(await ui.css("#b", "backgroundColor")).toBe(bg);
    expect(await ui.css("#c", "backgroundColor")).toBe(transparent);
  });

  it("divisor: linha de 1px com 8px de margem em cima e embaixo", async () => {
    await ui.mount(box(mi("a", "A") + '<hr class="menu-divider" id="dv">' + mi("b", "B")));
    expect((await ui.box("#dv")).h).toBe(1);
    expect(await ui.css("#dv", "marginTop")).toBe("8px");
    expect(await ui.css("#dv", "marginBottom")).toBe("8px");
    expect((await ui.box("#dv")).w).toBe((await ui.box("#m")).w);
    expect(await ui.css("#dv", "borderTopColor")).not.toBe(transparent);
  });

  it("item (button e link): hover e pressionado acendem a camada", async () => {
    await ui.mount(box(mi("a", "A") + mi("b", "B", "", "a")));
    await ui.page.mouse.move(1270, 710);
    for (const id of ["#a", "#b"]) {
      expect(await ui.css(id, "cursor")).toBe("pointer");
      expect(await layer(id)).toBe(transparent);
      await ui.hover(id);
      expect(await layer(id)).not.toBe(transparent);
      await ui.page.mouse.move(1270, 710);
      expect(await ui.pressing(id, () => layer(id))).not.toBe(transparent);
      await ui.page.mouse.move(1270, 710);
    }
  });

  it("foco por teclado: anel de 2px por dentro do item", async () => {
    await ui.mount(box(mi("a", "A")));
    await ui.focusKey("#a");
    expect(await ui.css("#a", "outlineStyle")).toBe("solid");
    expect(await ui.css("#a", "outlineWidth")).toBe("2px");
    expect(await ui.css("#a", "outlineOffset")).toBe("-2px");
  });

  it("desabilitado (aria-disabled e disabled): apagado, not-allowed, sem hover e sem fundo de selecao", async () => {
    await ui.mount(box(mi("a", "A", 'aria-disabled="true"', "a") + mi("b", "B", "disabled") + mi("c", "C", 'aria-disabled="true" aria-checked="true"') + mi("n", "N")));
    await ui.page.mouse.move(1270, 710);
    const normal = await ui.css("#n", "color");
    for (const id of ["#a", "#b", "#c"]) {
      expect(await ui.css(id, "cursor")).toBe("not-allowed");
      expect(await ui.css(id, "color")).not.toBe(normal);
      await ui.page.hover(id, { force: true });
      expect(await layer(id)).toBe(transparent);
    }
    expect(await ui.css("#c", "backgroundColor")).toBe(transparent);
  });

  it("muitos itens: o menu nao passa da altura da tela e rola", async () => {
    const many = Array.from({ length: 30 }, (_, i) => mi(`i${i}`, `Item ${i}`)).join("");
    await ui.mount(box(many));
    const r = await ui.page.evaluate(() => {
      const e = document.getElementById("m")!;
      return { h: e.getBoundingClientRect().height, vh: innerHeight, scrolls: e.scrollHeight > e.clientHeight, ov: getComputedStyle(e).overflowY };
    });
    expect(r.h).toBe(r.vh - 16);
    expect(r).toMatchObject({ scrolls: true, ov: "auto" });
  });

  it("popover: escondido ate abrir; abre com o botao e fecha com Esc", async () => {
    await ui.mount(pop());
    expect(await ui.css("#m", "display")).toBe("none");
    await open();
    expect(await ui.css("#m", "display")).toBe("flex");
    await ui.page.keyboard.press("Escape");
    await ui.page.waitForTimeout(80);
    expect(await ui.css("#m", "display")).toBe("none");
  });

  it("popover: clicar fora fecha e clicar num item com popovertargetaction=hide fecha", async () => {
    await ui.mount(pop("", mi("a", "Editar", 'popovertarget="m" popovertargetaction="hide"')));
    await open();
    await ui.page.mouse.click(20, 20);
    await ui.page.waitForTimeout(80);
    expect(await ui.css("#m", "display")).toBe("none");
    await open();
    await ui.page.click("#a");
    await ui.page.waitForTimeout(80);
    expect(await ui.css("#m", "display")).toBe("none");
  });

  it("popover padrao: abaixo do botao, alinhado ao inicio, com 4px de distancia", async () => {
    await ui.mount(pop());
    await open();
    const b = await ui.box("#o");
    const m = await ui.box("#m");
    expect(m.y).toBeCloseTo(b.b + 4, 0);
    expect(m.x).toBeCloseTo(b.x, 0);
  });

  it("menu-end: abaixo, alinhado ao fim do botao", async () => {
    await ui.mount(pop("menu-end"));
    await open();
    const b = await ui.box("#o");
    const m = await ui.box("#m");
    expect(m.y).toBeCloseTo(b.b + 4, 0);
    expect(m.r).toBeCloseTo(b.r, 0);
  });

  it("menu-top: acima do botao", async () => {
    await ui.mount(pop("menu-top"));
    await open();
    const b = await ui.box("#o");
    const m = await ui.box("#m");
    expect(m.b).toBeCloseTo(b.y - 4, 0);
    expect(m.x).toBeCloseTo(b.x, 0);
  });

  it("menu-side: ao lado do botao, com 4px de distancia", async () => {
    await ui.mount(pop("menu-side"));
    await open();
    const b = await ui.box("#o");
    const m = await ui.box("#m");
    expect(m.x).toBeCloseTo(b.r + 4, 0);
    expect(m.y).toBeCloseTo(b.y, 0);
  });

  it("sem espaco embaixo, o menu vira para cima sozinho", async () => {
    await ui.mount(pop("", "", "position:absolute;left:400px;top:680px"));
    await open();
    expect((await ui.box("#m")).b).toBeLessThanOrEqual((await ui.box("#o")).y);
  });

  it("variaveis --menu-radius, --menu-min, --menu-max e --menu-accent", async () => {
    await ui.mount(
      `<div style="padding:40px"><div style="display:inline-block"><div class="menu" id="m" style="--menu-radius: .75rem; --menu-min: 10rem; --menu-accent: rgb(255, 0, 0)">${mi("a", "Oi", 'aria-checked="true"')}</div></div></div>`,
    );
    expect(await ui.css("#m", "borderTopLeftRadius")).toBe("12px");
    expect((await ui.box("#m")).w).toBe(160);
    expect(await ui.css("#a", "backgroundColor")).toBe(await ui.color("color-mix(in oklab, rgb(255, 0, 0) 14%, transparent)"));
  });

  it("RTL: atalho e visto ficam na esquerda do item", async () => {
    await ui.mount(box(`<button class="menu-item" id="a" role="menuitem">Editar<span class="menu-shortcut" id="sc">Ctrl+E</span></button>`, "", "width:240px"), { dir: "rtl" });
    const a = await ui.box("#a");
    expect((await ui.box("#sc")).x).toBeCloseTo(a.x + 12, 0);
  });

  it("escala com o rem (html 24px => item de 72px, raio de 6px, minimo de 168px)", async () => {
    await ui.mount(`<div style="padding:40px"><div style="display:inline-block"><div class="menu" id="m">${mi("a", "Oi")}</div></div></div>`, { fontSize: "24px" });
    expect((await ui.box("#a")).h).toBe(72);
    expect(await ui.css("#m", "borderTopLeftRadius")).toBe("6px");
    expect((await ui.box("#m")).w).toBe(168);
    expect(await ui.css("#a", "paddingLeft")).toBe("18px");
  });
});