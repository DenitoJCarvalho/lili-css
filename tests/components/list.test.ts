import { describe, expect, it } from "vitest";
import { useBrowser } from "../support/browser";

const transparent = "rgba(0, 0, 0, 0)";
const ICON = '<span class="list-leading"><svg class="list-icon" id="ic" viewBox="0 0 24 24"><path d="M0 0h24v24H0z"/></svg></span>';
const item = (id: string, { tag = "a", attrs = "", lead = "", supporting = "", cls = "", trailing = "" } = {}) =>`
  <li>
    <${tag} class="list-item ${cls}" id="${id}" ${tag === "a"
      ? 'href="#"'
      : tag === "button"
        ? 'type="button"'
      : ""
    } ${attrs}>${lead}<span class="list-content">
      <span class="list-headline" id="${id}h">Maria Silva</span>
      ${supporting 
        ? `<span class="list-supporting" id="${id}s">${supporting}</span>`
        : ""}</span>
      ${trailing
        ? `<span class="list-trailing" id="${id}t">${trailing}</span>`
        : ""}</${tag}>
  </li>`
  ;

const list = (inner: string, style = "") => `<ul class="list" id="l" style="width:360px;${style}">${inner}</ul>`;

describe("Componente List", () => {
  const ui = useBrowser();
  const layer = (id: string) => ui.pseudo(id, "::after", "backgroundColor");

  it("lista: coluna sem marcadores, margem e padding", async () => {
    await ui.mount(list(item("a")));
    expect(await ui.css("#l", "display")).toBe("flex");
    expect(await ui.css("#l", "flexDirection")).toBe("column");
    expect(await ui.css("#l", "listStyleType")).toBe("none");
    expect(await ui.css("#l", "paddingLeft")).toBe("0px");
  });

  it("subcabecalho: 14px, 20px de linha, padding 16px/8px", async () => {
    await ui.mount(list('<li class="list-subheader" id="s">Recentes</li>' + item("a")));
    expect(await ui.css("#s", "fontSize")).toBe("14px");
    expect(await ui.css("#s", "paddingLeft")).toBe("16px");
    expect(await ui.css("#s", "paddingTop")).toBe("16px");
    expect(await ui.css("#s", "paddingBottom")).toBe("8px");
    expect(await ui.css("#s", "fontWeight")).toBe("500");
  });

  it("item de 1 linha: 56px de altura, largura toda, 16px de padding no inicio", async () => {
    await ui.mount(list(item("a")));
    expect(await ui.box("#a")).toMatchObject({ w: 360, h: 56 });
    expect(await ui.css("#a", "paddingLeft")).toBe("16px");
    expect(await ui.css("#a", "paddingRight")).toBe("24px");
    expect(await ui.css("#ah", "fontSize")).toBe("16px");
  });

  it("item com texto de apoio: 72px; apoio de 14px", async () => {
    await ui.mount(list(item("a", { supporting: "Reuniao amanha as 10h" })));
    expect((await ui.box("#a")).h).toBe(72);
    expect(await ui.css("#as", "fontSize")).toBe("14px");
  });

  it("list-item-three: 88px com apoio de 2 linhas cortado na terceira", async () => {
    await ui.mount(list(item("a", { cls: "list-item-three", supporting: "texto longo ".repeat(40) })));
    expect((await ui.box("#a")).h).toBe(88);
    expect(await ui.css("#as", "overflow")).toBe("hidden");
    const lines = await ui.page.evaluate(() => {
      const e = document.getElementById("as")!;
      return Math.round(e.getBoundingClientRect().height / 20);
    });
    expect(lines).toBe(2);
  });

  it("overline de 11px acima do titulo", async () => {
    await ui.mount(list('<li><a class="list-item" href="#"><span class="list-content"><span class="list-overline" id="o">Overline</span><span class="list-headline" id="h">T</span></span></a></li>'));
    expect(await ui.css("#o", "fontSize")).toBe("11px");
    expect((await ui.box("#o")).y).toBeLessThan((await ui.box("#h")).y);
  });

  it("inicio: icone de 24px, avatar redondo de 40px, miniatura de 56x56 e video de 100x56", async () => {
    await ui.mount(
      list(
        item("a", { lead: ICON }) +
          item("b", { lead: '<span class="list-avatar" id="av">M</span>' }) +
          item("c", { lead: '<span class="list-thumb" id="th"></span>' }) +
          item("d", { lead: '<span class="list-video" id="vd"></span>' }),
      ),
    );
    expect(await ui.box("#ic")).toMatchObject({ w: 24, h: 24 });
    expect(await ui.box("#av")).toMatchObject({ w: 40, h: 40 });
    expect(await ui.css("#av", "borderTopLeftRadius")).toBe("50%");
    expect(await ui.css("#av", "backgroundColor")).toBe(await ui.color("var(--clr-primary)"));
    expect(await ui.box("#th")).toMatchObject({ w: 56, h: 56 });
    expect(await ui.css("#th", "borderTopLeftRadius")).toBe("12px");
    expect(await ui.box("#vd")).toMatchObject({ w: 100, h: 56 });
    expect((await ui.box("#c")).h).toBe(72); // miniatura de 56px + 8px de padding em cima e embaixo
  });

  it("espaco de 16px entre inicio e texto; trailing vai para o fim", async () => {
    await ui.mount(list(item("a", { lead: '<span class="list-avatar" id="av">M</span>', trailing: "10:30" })));
    expect((await ui.box("#ah")).x - (await ui.box("#av")).r).toBe(16);
    expect((await ui.box("#at")).r).toBeCloseTo((await ui.box("#a")).r - 24, 0);
    expect(await ui.css("#at", "fontSize")).toBe("12px");
  });

  it("item selecionado (aria-selected e aria-current true/page): fundo de 14% do tema", async () => {
    const bg = await ui.color("color-mix(in oklab, var(--clr-primary) 14%, transparent)");
    for (const attrs of ['aria-selected="true"', 'aria-current="true"', 'aria-current="page"']) {
      await ui.mount(list(item("a", { attrs, lead: ICON }) + item("b")));
      expect(await ui.css("#a", "backgroundColor")).toBe(bg);
      expect(await ui.css("#b", "backgroundColor")).toBe(transparent);
    }
  });

  it("selecionado: icone do inicio ganha a cor do tema", async () => {
    await ui.mount(list(item("a", { attrs: 'aria-current="page"', lead: '<span class="list-leading" id="ld">*</span>' }) + item("b", { lead: '<span class="list-leading" id="ld2">*</span>' })));
    expect(await ui.css("#ld", "color")).not.toBe(await ui.css("#ld2", "color"));
  });

  it("item clicavel (a e button): cursor pointer, camada de hover e de pressionado", async () => {
    await ui.mount(list(item("a") + item("b", { tag: "button" })));
    await ui.page.mouse.move(1270, 710); // o mount deixa o mouse em (0,0), em cima do primeiro item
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

  it("item sem link nem botao (div): sem cursor de clique e sem camada de hover", async () => {
    await ui.mount(list(item("a", { tag: "div" })));
    expect(await ui.css("#a", "cursor")).toBe("auto");
    await ui.hover("#a");
    expect(await ui.pseudo("#a", "::after", "content")).toBe("none");
  });

  it("foco por teclado: anel de 2px por dentro do item", async () => {
    await ui.mount(list(item("a")));
    await ui.focusKey("#a");
    expect(await ui.css("#a", "outlineStyle")).toBe("solid");
    expect(await ui.css("#a", "outlineWidth")).toBe("2px");
    expect(await ui.css("#a", "outlineOffset")).toBe("-2px");
  });

  it("desabilitado (aria-disabled e disabled): apagado, cursor not-allowed, sem hover e sem fundo de selecao", async () => {
    await ui.mount(
      list(
        item("a", { attrs: 'aria-disabled="true"', supporting: "x", trailing: "t" }) +
          item("b", { tag: "button", attrs: "disabled" }) +
          item("c", { attrs: 'aria-disabled="true" aria-current="page"' }) +
          item("n"),
      ),
    );
    const normal = await ui.css("#nh", "color");
    for (const id of ["#a", "#b", "#c"]) {
      expect(await ui.css(id, "cursor")).toBe("not-allowed");
      expect(await ui.css(id, "color")).not.toBe(normal);
      await ui.page.hover(id, { force: true });
      expect(await layer(id)).toBe(transparent);
    }
    expect(await ui.css("#c", "backgroundColor")).toBe(transparent);
    expect(await ui.css("#at", "color")).toBe(await ui.css("#a", "color"));
  });

  it("--list-radius arredonda os itens e a camada de estado", async () => {
    await ui.mount(list(item("a"), "--list-radius: 1rem"));
    expect(await ui.css("#a", "borderTopLeftRadius")).toBe("16px");
    expect(await ui.pseudo("#a", "::after", "borderTopLeftRadius")).toBe("16px");
  });

  it("--list-accent troca a cor do selecionado e do avatar", async () => {
    await ui.mount(list(item("a", { attrs: 'aria-current="page"', lead: '<span class="list-avatar" id="av">M</span>' }), "--list-accent: rgb(255, 0, 0)"));
    expect(await ui.css("#av", "backgroundColor")).toBe("rgb(255, 0, 0)");
    expect(await ui.css("#a", "backgroundColor")).toBe(await ui.color("color-mix(in oklab, rgb(255, 0, 0) 14%, transparent)"));
  });

  it("--list-pad muda o recuo dos itens e do subcabecalho", async () => {
    await ui.mount(list('<li class="list-subheader" id="s">x</li>' + item("a"), "--list-pad: 2rem"));
    expect(await ui.css("#a", "paddingLeft")).toBe("32px");
    expect(await ui.css("#s", "paddingLeft")).toBe("32px");
  });

  it("divisor dentro da lista (li.divider) ocupa a largura toda", async () => {
    await ui.mount(list(item("a") + '<li role="separator" class="divider" id="dv"></li>' + item("b")));
    expect(await ui.box("#dv")).toMatchObject({ w: 360, h: 1 });
  });

  it("RTL: o inicio do item fica na direita e o fim na esquerda", async () => {
    await ui.mount(list(item("a", { lead: '<span class="list-avatar" id="av">M</span>', trailing: "10:30" })), { dir: "rtl" });
    const a = await ui.box("#a");
    expect((await ui.box("#av")).x).toBeGreaterThan(a.x + a.w / 2);
    expect((await ui.box("#at")).x).toBeLessThan(a.x + 40);
  });

  it("escala com o rem (html 24px => item de 84px, avatar de 60px, titulo de 24px)", async () => {
    await ui.mount(list(item("a", { lead: '<span class="list-avatar" id="av">M</span>' })), { fontSize: "24px" });
    expect((await ui.box("#a")).h).toBe(84);
    expect(await ui.box("#av")).toMatchObject({ w: 60, h: 60 });
    expect(await ui.css("#ah", "fontSize")).toBe("24px");
    expect(await ui.css("#a", "paddingLeft")).toBe("24px");
  });
});