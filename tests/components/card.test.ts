import { describe, expect, it } from "vitest";
import { useBrowser } from "../support/browser";

const CARD = `
  <article class="card card-elevated" style="width:300px">
    <header class="card-header">
      <span class="card-avatar">L</span>
      <div>
        <h3 class="card-title">Titulo</h3>
        <p class="card-subtitle">Sub</p>
      </div>
    </header>
    <div class="card-body" id="body">Texto</div>
    <footer class="card-actions"><button class="btn-text">Abrir</button></footer>
  </article>`
;

describe("Componente Card", () => {
  const ui = useBrowser();

  it("card-elevated: coluna, raio de 12px e sombra", async () => {
    await ui.mount(CARD);
    expect(await ui.css(".card", "display")).toBe("flex");
    expect(await ui.css(".card", "flexDirection")).toBe("column");
    expect(await ui.css(".card", "borderTopLeftRadius")).toBe("12px");
    expect(await ui.css(".card", "boxShadow")).toContain("rgba(0, 0, 0, 0.3)");
  });

  it("card-filled: sem sombra e com fundo mais marcado que o elevated", async () => {
    await ui.mount('<article class="card card-filled" id="f">x</article><article class="card card-elevated" id="e">x</article>');
    expect(await ui.css("#f", "boxShadow")).not.toContain("rgba(0, 0, 0, 0.3)");
    expect(await ui.css("#f", "backgroundColor")).not.toBe(await ui.css("#e", "backgroundColor"));
  });

  it("card-outlined: contorno de 1px, sem sombra", async () => {
    await ui.mount('<article class="card card-outlined">x</article>');
    expect(await ui.css(".card", "borderTopWidth")).toBe("1px");
    expect(await ui.css(".card", "borderTopColor")).not.toBe("rgba(0, 0, 0, 0)");
    expect(await ui.css(".card", "boxShadow")).not.toContain("rgba(0, 0, 0, 0.3)");
  });

  it("partes: header e body com 16px de padding; avatar circular de 40px", async () => {
    await ui.mount(CARD);
    expect(await ui.css(".card-header", "padding")).toBe("16px");
    expect(await ui.css(".card-header", "display")).toBe("flex");
    expect(await ui.box(".card-avatar")).toMatchObject({ w: 40, h: 40 });
    expect(await ui.css(".card-avatar", "borderTopLeftRadius")).toBe("50%");
  });

  it("body sozinho tem 16px de padding nos quatro lados", async () => {
    await ui.mount('<article class="card card-filled"><div class="card-body">x</div></article>');
    expect(await ui.css(".card-body", "padding")).toBe("16px");
  });

  it("actions: botoes alinhados ao fim", async () => {
    await ui.mount(CARD);
    expect(await ui.css(".card-actions", "display")).toBe("flex");
    expect(await ui.css(".card-actions", "justifyContent")).toMatch(/end/);
  });

  it("card-horizontal: imagem ao lado do conteudo", async () => {
    await ui.mount('<article class="card card-outlined card-horizontal"><img class="card-media" alt="" style="width:100px;height:80px"><div class="card-main">x</div></article>');
    expect(await ui.css(".card", "flexDirection")).toBe("row");
  });

  it("card-interactive: cursor pointer; selecionado ganha anel; desabilitado fica apagado", async () => {
    await ui.mount(
      '<a class="card card-filled card-interactive" id="i" href="#">i</a>' +
        '<a class="card card-filled card-interactive" id="s" href="#" aria-selected="true">s</a>' +
        '<a class="card card-filled card-interactive" id="d" href="#" aria-disabled="true">d</a>',
    );
    expect(await ui.css("#i", "cursor")).toBe("pointer");
    expect(await ui.css("#s", "boxShadow")).toContain("inset");
    expect(await ui.css("#d", "cursor")).toBe("not-allowed");
    expect(await ui.css("#d", "opacity")).toBe("0.38");
  });

  it("card-interactive mostra anel de foco com o teclado", async () => {
    await ui.mount('<a class="card card-filled card-interactive" id="i" href="#">i</a>');
    await ui.focusKey("#i");
    const outline = await ui.css("#i", "outlineStyle");
    const shadow = await ui.css("#i", "boxShadow");
    expect(outline === "solid" || shadow.includes("inset") || shadow.includes(" 2px")).toBe(true);
  });

  it("ajuste por variavel: --card-pad e --card-radius", async () => {
    await ui.mount('<article class="card card-filled" style="--card-pad: 2rem; --card-radius: 1.5rem"><div class="card-body">x</div></article>');
    expect(await ui.css(".card-body", "padding")).toBe("32px");
    expect(await ui.css(".card", "borderTopLeftRadius")).toBe("24px");
  });

  it("utilitario d-none vence o componente", async () => {
    await ui.mount('<article class="card card-filled d-none">x</article>');
    expect(await ui.css(".card", "display")).toBe("none");
  });

  it("escala com o rem (html 24px => padding de 24px e raio de 18px)", async () => {
    await ui.mount('<article class="card card-filled"><div class="card-body">x</div></article>', { fontSize: "24px" });
    expect(await ui.css(".card-body", "padding")).toBe("24px");
    expect(await ui.css(".card", "borderTopLeftRadius")).toBe("18px");
  });
});