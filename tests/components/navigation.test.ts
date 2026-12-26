import { describe, expect, it } from "vitest";
import { useBrowser } from "../support/browser";

const transparent = "rgba(0, 0, 0, 0)";
const SVG = '<svg class="drawer-icon" id="ic" viewBox="0 0 24 24"><path d="M0 0h24v24H0z"/></svg>';
const drawer = (cls = "", style = "", attrs = 'id="dr"') =>`
  <nav class="drawer ${cls}" ${attrs} style="${style}">
    <h2 class="drawer-title" id="ti">Lili</h2>
    <a class="drawer-item" id="cur" href="#" aria-current="page">${SVG}Entrada
      <span class="drawer-badge" id="bd">24</span>
    </a>
    <a class="drawer-item" id="oth" href="#">Enviados</a>
    <a class="drawer-item" id="dis" href="#" aria-disabled="true">Spam</a>
    <hr class="drawer-divider" id="dv">
    <p class="drawer-label" id="lb">Marcadores</p>
  </nav>
`;
const rail = (style = "") => `
  <nav class="rail" id="rl" style="height:500px;${style}">
    <div class="rail-top">
      <button class="rail-menu" id="mn" aria-label="Menu">=</button>
    </div>
    
    <a class="rail-item" id="cur" href="#" aria-current="page">
      <span class="rail-icon" id="ic">*
        <span class="rail-badge" id="bg">3</span>
      </span>
      <span class="rail-label" id="lb">Entrada</span>
    </a>

    <a class="rail-item" id="oth" href="#">
      <span class="rail-icon" id="ic2">*</span>
      <span class="rail-label" id="lb2">Env</span>
    </a>

    <a class="rail-item" id="dis" href="#" aria-disabled="true">
      <span class="rail-icon" id="ic3">*</span>
      <span class="rail-label">Off</span>
    </a>

    <span class="rail-spacer" id="sp"></span>
    <a class="rail-item" id="cfg" href="#">
      <span class="rail-icon">*</span>
      <span class="rail-label">Cfg</span>
    </a>

  </nav>`
;

describe("Componente Navigation", () => {
  const ui = useBrowser();
  const away = () => ui.page.mouse.move(1270, 790);

  describe("Drawer", () => {
    it("360px de largura, coluna, padding de 12px e fundo suave", async () => {
      await ui.mount(drawer());
      expect((await ui.box("#dr")).w).toBe(360);
      expect(await ui.css("#dr", "flexDirection")).toBe("column");
      expect(await ui.css("#dr", "padding")).toBe("12px");
      expect(await ui.css("#dr", "backgroundColor")).not.toBe(transparent);
    });

    it("nao passa da largura do container (max-inline-size: 100%)", async () => {
      await ui.mount(`<div style="width:300px">${drawer()}</div>`);
      expect((await ui.box("#dr")).w).toBe(300);
    });

    it("item: 56px de altura, largura de 336px, raio de 28px, icone de 24px e 12px de espaco", async () => {
      await ui.mount(drawer());
      expect(await ui.box("#oth")).toMatchObject({ w: 336, h: 56 });
      expect(await ui.css("#oth", "borderTopLeftRadius")).toBe("28px");
      expect(await ui.box("#ic")).toMatchObject({ w: 24, h: 24 });
      expect(await ui.css("#cur", "columnGap")).toBe("12px");
      expect(await ui.css("#oth", "paddingLeft")).toBe("16px");
    });

    it("titulo de 22px, rotulo de secao de 12px e divisor de 1px", async () => {
      await ui.mount(drawer());
      expect(await ui.css("#ti", "fontSize")).toBe("22px");
      expect(await ui.css("#lb", "fontSize")).toBe("12px");
      expect((await ui.box("#dv")).h).toBe(1);
      expect(await ui.css("#dv", "marginTop")).toBe("8px");
    });

    it("item atual (aria-current=page): fundo de 16% do tema; os outros sem fundo", async () => {
      await ui.mount(drawer());
      await away();
      expect(await ui.css("#cur", "backgroundColor")).toBe(await ui.color("color-mix(in oklab, var(--clr-primary) 16%, transparent)"));
      expect(await ui.css("#oth", "backgroundColor")).toBe(transparent);
      expect(await ui.css("#cur", "color")).not.toBe(await ui.css("#oth", "color"));
    });

    it("selo vai para o fim do item", async () => {
      await ui.mount(drawer());
      expect((await ui.box("#bd")).r).toBeCloseTo((await ui.box("#cur")).r - 24, 0);
    });

    it("hover: fundo aparece no item normal e fica mais forte no item atual", async () => {
      await ui.mount(drawer());
      await away();
      await ui.hover("#oth");
      expect(await ui.css("#oth", "backgroundColor")).not.toBe(transparent);
      const antes = await (async () => {
        await away();
        return ui.css("#cur", "backgroundColor");
      })();
      await ui.hover("#cur");
      expect(await ui.css("#cur", "backgroundColor")).not.toBe(antes);
    });

    it("foco por teclado: anel de 2px por dentro do item", async () => {
      await ui.mount(drawer());
      await ui.focusKey("#oth");
      expect(await ui.css("#oth", "outlineStyle")).toBe("solid");
      expect(await ui.css("#oth", "outlineWidth")).toBe("2px");
      expect(await ui.css("#oth", "outlineOffset")).toBe("-2px");
    });

    it("desabilitado: apagado, cursor not-allowed e sem fundo no hover", async () => {
      await ui.mount(drawer());
      await ui.page.hover("#dis", { force: true });
      expect(await ui.css("#dis", "cursor")).toBe("not-allowed");
      expect(await ui.css("#dis", "backgroundColor")).toBe(transparent);
      expect(await ui.css("#dis", "color")).not.toBe(await ui.css("#oth", "color"));
    });

    it("--drawer-width e --nav-accent", async () => {
      await ui.mount(drawer("", "--drawer-width: 17.5rem; --nav-accent: rgb(255, 0, 0)"));
      expect((await ui.box("#dr")).w).toBe(280);
      await away();
      expect(await ui.css("#cur", "backgroundColor")).toBe(await ui.color("color-mix(in oklab, rgb(255, 0, 0) 16%, transparent)"));
    });

    it("modal (popover): escondido ate abrir; abre colado no canto, com altura da tela e fundo escurecido", async () => {
      await ui.mount(`<button id="o" popovertarget="m">menu</button>${drawer("drawer-modal", "", 'id="m" popover')}`);
      expect(await ui.css("#m", "display")).toBe("none");
      await ui.page.click("#o");
      await ui.page.waitForTimeout(400);
      const b = await ui.box("#m");
      const vp = await ui.page.evaluate(() => ({ w: innerWidth, h: innerHeight }));
      expect(await ui.css("#m", "position")).toBe("fixed");
      expect(b).toMatchObject({ x: 0, y: 0, w: 360, h: vp.h });
      expect(await ui.css("#m", "borderTopRightRadius")).toBe("16px");
      expect(await ui.css("#m", "borderTopLeftRadius")).toBe("0px");
      expect(await ui.pseudo("#m", "::backdrop", "backgroundColor")).not.toBe(transparent);
    });

    it("modal: Esc fecha e volta a ficar escondido", async () => {
      await ui.mount(`<button id="o" popovertarget="m">menu</button>${drawer("drawer-modal", "", 'id="m" popover')}`);
      await ui.page.click("#o");
      await ui.page.waitForTimeout(400);
      await ui.page.keyboard.press("Escape");
      await ui.page.waitForTimeout(400);
      expect(await ui.css("#m", "display")).toBe("none");
    });

    it("modal em RTL: abre colado na direita", async () => {
      await ui.mount(`<button id="o" popovertarget="m">menu</button>${drawer("drawer-modal", "", 'id="m" popover')}`, { dir: "rtl" });
      await ui.page.click("#o");
      await ui.page.waitForTimeout(400);
      const b = await ui.box("#m");
      const vp = await ui.page.evaluate(() => innerWidth);
      expect(b.r).toBeCloseTo(vp, 0);
      expect(await ui.css("#m", "borderTopLeftRadius")).toBe("16px");
    });
  });

  describe("Rail", () => {
    it("80px de largura, coluna e itens centralizados", async () => {
      await ui.mount(rail());
      expect((await ui.box("#rl")).w).toBe(80);
      expect(await ui.css("#rl", "flexDirection")).toBe("column");
      const r = await ui.box("#rl");
      const i = await ui.box("#ic");
      expect(i.x + i.w / 2).toBeCloseTo(r.x + r.w / 2, 0);
    });

    it("icone de 56x32 com raio de 16px; rotulo de 12px", async () => {
      await ui.mount(rail());
      expect(await ui.box("#ic")).toMatchObject({ w: 56, h: 32 });
      expect(await ui.css("#ic", "borderTopLeftRadius")).toBe("16px");
      expect(await ui.css("#lb", "fontSize")).toBe("12px");
      expect((await ui.box("#lb")).y).toBeGreaterThan((await ui.box("#ic")).b);
    });

    it("item atual: fundo de 20% do tema no icone e rotulo em negrito; os outros sem fundo", async () => {
      await ui.mount(rail());
      await away();
      expect(await ui.css("#ic", "backgroundColor")).toBe(await ui.color("color-mix(in oklab, var(--clr-primary) 20%, transparent)"));
      expect(await ui.css("#ic2", "backgroundColor")).toBe(transparent);
      expect(await ui.css("#lb", "fontWeight")).toBe("700");
      expect(await ui.css("#lb2", "fontWeight")).toBe("500");
    });

    it("botao de menu: 56x56 redondo com hover", async () => {
      await ui.mount(rail());
      await away();
      expect(await ui.box("#mn")).toMatchObject({ w: 56, h: 56 });
      expect(await ui.css("#mn", "borderTopLeftRadius")).toBe("28px");
      expect(await ui.css("#mn", "backgroundColor")).toBe(transparent);
      await ui.hover("#mn");
      expect(await ui.css("#mn", "backgroundColor")).not.toBe(transparent);
    });

    it("hover acende o fundo do icone", async () => {
      await ui.mount(rail());
      await away();
      await ui.hover("#oth");
      expect(await ui.css("#ic2", "backgroundColor")).not.toBe(transparent);
    });

    it("foco por teclado: anel no icone, nao no item inteiro", async () => {
      await ui.mount(rail());
      await ui.focusKey("#oth");
      expect(await ui.css("#oth", "outlineStyle")).toBe("none");
      expect(await ui.css("#ic2", "outlineStyle")).toBe("solid");
      expect(await ui.css("#ic2", "outlineWidth")).toBe("2px");
    });

    it("desabilitado: cursor not-allowed, apagado e sem fundo no hover", async () => {
      await ui.mount(rail());
      await ui.page.hover("#dis", { force: true });
      expect(await ui.css("#dis", "cursor")).toBe("not-allowed");
      expect(await ui.css("#ic3", "backgroundColor")).toBe(transparent);
      expect(await ui.css("#dis", "color")).not.toBe(await ui.css("#oth", "color"));
    });

    it("selo: bolinha vermelha no canto de cima do icone", async () => {
      await ui.mount(rail());
      const ic = await ui.box("#ic");
      const bg = await ui.box("#bg");
      expect(await ui.css("#bg", "backgroundColor")).toBe(await ui.color("var(--clr-danger)"));
      expect(bg.h).toBe(16);
      expect(bg.y).toBeLessThan(ic.y + 4);
      expect(bg.x).toBeGreaterThan(ic.x + ic.w / 2 - 2);
    });

    it("rail-spacer empurra o ultimo item para o fim (respeitando 56px de padding embaixo)", async () => {
      await ui.mount(rail());
      const r = await ui.box("#rl");
      expect((await ui.box("#cfg")).b).toBeCloseTo(r.b - 56, 0);
      expect((await ui.box("#cfg")).y).toBeGreaterThan((await ui.box("#dis")).b + 12);
    });

    it("--rail-width ajusta a largura", async () => {
      await ui.mount(rail("--rail-width: 6rem"));
      expect((await ui.box("#rl")).w).toBe(96);
    });
  });

  it("escala com o rem (html 24px => drawer 540px com item de 84px, rail 120px com icone de 84x48)", async () => {
    await ui.mount(drawer(), { fontSize: "24px" });
    expect((await ui.box("#dr")).w).toBe(540);
    expect((await ui.box("#oth")).h).toBe(84);
    expect(await ui.css("#oth", "borderTopLeftRadius")).toBe("42px");
    await ui.mount(rail(), { fontSize: "24px" });
    expect((await ui.box("#rl")).w).toBe(120);
    expect(await ui.box("#ic")).toMatchObject({ w: 84, h: 48 });
  });
});