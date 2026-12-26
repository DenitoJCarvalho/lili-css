import { describe, expect, it } from "vitest";
import { useBrowser } from "../support/browser";

const transparent = "rgba(0, 0, 0, 0)";

const ICON = `
  <svg class="search-icon" id="ic" viewBox="0 0 24 24">
    <path d="M0 0h24v24H0z"/>
  </svg>`
  ;

const CLEAR = `
  <button class="search-clear" id="x" type="reset" aria-label="Limpar">
    <svg viewBox="0 0 24 24"><path d="M0 0h24v24H0z"/></svg>
  </button>`
;

const barra = (input = "", style = "") => `
  <label class="search" id="s" style="${style}">${ICON}
    <input id="i" type="search" placeholder="Buscar" aria-label="Buscar" ${input}>${CLEAR}
  </label>`
  ;

const results = Array.from({ length: 12 }, (_, i) => `
  <li>
    <a class="list-item" id="r${i}" href="#">
      <span class="list-content">
        <span class="list-headline">Resultado ${i}</span>
      </span>
    </a>
  </li>`).join("")
;

const box = (extra = "", boxStyle = "", barStyle = "", input = "") =>`
  <div style="padding:40px">
    <form class="search-box" id="b" role="search" ${extra} style="${boxStyle}">
      ${barra(input, barStyle)}
      <div class="search-view" id="v">
        <ul class="list">${results}</ul>
      </div>
    </form>
  </div>`
;

describe("Componente Search", () => {
  const ui = useBrowser();
  const away = () => ui.page.mouse.move(1270, 790);

  it("barra: 56px de altura, raio de 28px, flex com 16px de padding e de espaco, sombra e fundo suave", async () => {
    await ui.mount(`<div style="padding:40px">${barra()}</div>`);
    expect((await ui.box("#s")).h).toBe(56);
    expect(await ui.css("#s", "borderTopLeftRadius")).toBe("28px");
    expect(await ui.css("#s", "display")).toBe("flex");
    expect(await ui.css("#s", "paddingLeft")).toBe("16px");
    expect(await ui.css("#s", "columnGap")).toBe("16px");
    expect(await ui.css("#s", "boxShadow")).not.toBe("none");
    expect(await ui.css("#s", "backgroundColor")).not.toBe(transparent);
    expect(await ui.css("#s", "cursor")).toBe("text");
  });

  it("icone de 24x24 no inicio e campo ocupando o resto, sem borda, com fonte de 16px", async () => {
    await ui.mount(`<div style="padding:40px;width:400px">${barra()}</div>`);
    expect(await ui.box("#ic")).toMatchObject({ w: 24, h: 24 });
    const s = await ui.box("#s");
    const i = await ui.box("#i");
    expect(i.x).toBeGreaterThan((await ui.box("#ic")).r);
    expect(i.r).toBeLessThan(s.r);
    expect(i.h).toBe(56);
    expect(await ui.css("#i", "borderTopWidth")).toBe("0px");
    expect(await ui.css("#i", "fontSize")).toBe("16px");
    expect(await ui.css("#i", "backgroundColor")).toBe(transparent);
  });

  it("largura: preenche o container ate 720px", async () => {
    await ui.mount(`<div style="width:1000px">${box().replace('style="padding:40px"', "")}</div>`);
    expect((await ui.box("#b")).w).toBe(720);
    await ui.mount(`<div style="width:500px">${box().replace('style="padding:40px"', "")}</div>`);
    expect((await ui.box("#b")).w).toBe(500);
    expect((await ui.box("#s")).w).toBe(500);
  });

  it("botao limpar: escondido sem texto, aparece ao digitar e o clique limpa o campo", async () => {
    await ui.mount(box());
    expect(await ui.css("#x", "visibility")).toBe("hidden");
    await ui.page.fill("#i", "lili");
    expect(await ui.css("#x", "visibility")).toBe("visible");
    expect(await ui.box("#x")).toMatchObject({ w: 40, h: 40 });
    expect(await ui.css("#x", "borderTopLeftRadius")).toBe("50%");
    await ui.page.click("#x");
    expect(await ui.page.inputValue("#i")).toBe("");
    expect(await ui.css("#x", "visibility")).toBe("hidden");
  });

  it("limpar fica encostado no fim da barra (margem negativa de 8px)", async () => {
    await ui.mount(`<div style="padding:40px;width:400px">${barra('value="oi"')}</div>`);
    const s = await ui.box("#s");
    expect((await ui.box("#x")).r).toBeCloseTo(s.r - 16 + 8, 0);
  });

  it("hover na barra acende a camada; hover no limpar acende o botao", async () => {
    await ui.mount(box("", "", "", 'value="oi"'));
    await away();
    expect(await ui.pseudo("#s", "::after", "backgroundColor")).toBe(transparent);
    await ui.hover("#s");
    expect(await ui.pseudo("#s", "::after", "backgroundColor")).not.toBe(transparent);
    await away();
    expect(await ui.css("#x", "backgroundColor")).toBe(transparent);
    await ui.hover("#x");
    expect(await ui.css("#x", "backgroundColor")).not.toBe(transparent);
  });

  it("foco no campo: anel de 2px na cor do tema em volta da barra", async () => {
    await ui.mount(box());
    expect(await ui.css("#s", "outlineStyle")).toBe("none");
    await ui.page.focus("#i");
    expect(await ui.css("#s", "outlineStyle")).toBe("solid");
    expect(await ui.css("#s", "outlineWidth")).toBe("2px");
    expect(await ui.css("#s", "outlineColor")).toBe(await ui.color("var(--clr-primary)"));
    expect(await ui.css("#i", "outlineStyle")).toBe("none");
  });

  it("foco por teclado no limpar mostra anel", async () => {
    await ui.mount(box("", "", "", 'value="oi"'));
    await ui.focusKey("#x");
    expect(await ui.css("#x", "outlineStyle")).toBe("solid");
  });

  it("painel de resultados: escondido ate focar a barra", async () => {
    await ui.mount(box());
    expect(await ui.css("#v", "display")).toBe("none");
    await ui.page.focus("#i");
    expect(await ui.css("#v", "display")).toBe("block");
  });

  it("painel aberto: 4px abaixo da barra, mesma largura, raio de 28px, padding de 8px, sombra e acima do resto", async () => {
    await ui.mount(box());
    await ui.page.focus("#i");
    await ui.page.waitForTimeout(200);
    const s = await ui.box("#s");
    const v = await ui.box("#v");
    expect(v.y).toBeCloseTo(s.b + 4, 0);
    expect(v.x).toBeCloseTo(s.x, 0);
    expect(v.w).toBeCloseTo(s.w, 0);
    expect(await ui.css("#v", "borderTopLeftRadius")).toBe("28px");
    expect(await ui.css("#v", "paddingTop")).toBe("8px");
    expect(await ui.css("#v", "boxShadow")).not.toBe("none");
    expect(await ui.css("#v", "zIndex")).toBe("20");
    expect(await ui.css("#v", "position")).toBe("absolute");
  });

  it("muitos resultados: painel limitado a 400px de altura e rola; item de 56px", async () => {
    await ui.mount(box());
    await ui.page.focus("#i");
    await ui.page.waitForTimeout(200);
    expect((await ui.box("#v")).h).toBe(400);
    const r = await ui.page.evaluate(() => {
      const e = document.getElementById("v")!;
      return { scrolls: e.scrollHeight > e.clientHeight, ov: getComputedStyle(e).overflowY };
    });
    expect(r).toEqual({ scrolls: true, ov: "auto" });
    expect((await ui.box("#r0")).h).toBeGreaterThanOrEqual(56);
  });

  it("painel continua aberto com o foco num resultado e fecha quando o foco sai do formulario", async () => {
    await ui.mount(box() + '<button id="fora">fora</button>');
    await ui.page.focus("#i");
    await ui.page.focus("#r0");
    expect(await ui.css("#v", "display")).toBe("block");
    await ui.page.focus("#fora");
    expect(await ui.css("#v", "display")).toBe("none");
  });

  it('data-open="true" abre o painel sem foco (controle por JS)', async () => {
    await ui.mount(box('data-open="true"'));
    expect(await ui.css("#v", "display")).toBe("block");
  });

  it("so a barra (sem caixa nem painel) funciona sozinha com a largura toda", async () => {
    await ui.mount(`<div style="padding:40px"><div style="width:500px">${barra()}</div></div>`);
    expect((await ui.box("#s")).w).toBe(500);
    expect((await ui.box("#s")).h).toBe(56);
  });

  it("desabilitado: apagado, cursor not-allowed, sem sombra e sem camada de hover", async () => {
    await ui.mount(`<div style="padding:40px">${barra("disabled")}</div>`);
    await ui.page.hover("#s", { force: true });
    expect(await ui.css("#s", "cursor")).toBe("not-allowed");
    expect(await ui.css("#s", "boxShadow")).toBe("none");
    expect(await ui.pseudo("#s", "::after", "backgroundColor")).toBe(transparent);
  });

  it("variaveis: --search-radius e --search-accent na barra mudam a barra; na caixa mudam o painel; --search-max limita a largura", async () => {
    await ui.mount(box("", "--search-radius: .75rem; --search-max: 30rem", "--search-radius: 1rem; --search-accent: rgb(255, 0, 0)"));
    expect(await ui.css("#s", "borderTopLeftRadius")).toBe("16px");
    expect(await ui.css("#v", "borderTopLeftRadius")).toBe("12px");
    expect((await ui.box("#b")).w).toBe(480);
    await ui.page.focus("#i");
    expect(await ui.css("#s", "outlineColor")).toBe("rgb(255, 0, 0)");
  });

  it("RTL: icone na direita e limpar na esquerda", async () => {
    await ui.mount(`<div style="padding:40px;width:400px">${barra('value="oi"')}</div>`, { dir: "rtl" });
    const s = await ui.box("#s");
    expect((await ui.box("#ic")).x).toBeGreaterThan(s.x + s.w / 2);
    expect((await ui.box("#x")).x).toBeLessThan(s.x + s.w / 2);
  });

  it("escala com o rem (html 24px => barra de 84px, raio de 42px, icone de 36px, painel a 6px)", async () => {
    await ui.mount(box(), { fontSize: "24px" });
    expect((await ui.box("#s")).h).toBe(84);
    expect(await ui.css("#s", "borderTopLeftRadius")).toBe("42px");
    expect(await ui.box("#ic")).toMatchObject({ w: 36, h: 36 });
    await ui.page.focus("#i");
    await ui.page.waitForTimeout(200);
    expect((await ui.box("#v")).y).toBeCloseTo((await ui.box("#s")).b + 6, 0);
  });
});