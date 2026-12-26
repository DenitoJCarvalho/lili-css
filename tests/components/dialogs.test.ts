import { describe, expect, it } from "vitest";
import { useBrowser } from "../support/browser";

const transparent = "rgba(0, 0, 0, 0)";
const ICON = '<svg class="dialog-icon" id="ic" viewBox="0 0 24 24"><path d="M0 0h24v24H0z"/></svg>';
const dlg = (cls = "", inner = "", style = "") =>`
  <button id="open" type="button">abrir</button>
  <dialog id="d" class="dialog ${cls}" style="${style}" aria-labelledby="t">
    ${inner || `
      <h2 id="t" class="dialog-title">Excluir arquivo?</h2>
      <div class="dialog-body" id="b">Essa acao nao pode ser desfeita.</div>
      <div class="dialog-actions" id="a">
        <button class="btn-text" id="cancel" type="button">Cancelar</button>
        <button class="btn-text" id="ok" type="button">Excluir</button>
      </div>`}
  </dialog>`;

describe("Componente Dialogs", () => {
  const ui = useBrowser();
  const show = () => ui.page.evaluate(() => (document.getElementById("d") as HTMLDialogElement).showModal());
  const isOpen = () => ui.page.evaluate(() => (document.getElementById("d") as HTMLDialogElement).open);

  it("fechado: nao aparece e nao ocupa espaco", async () => {
    await ui.mount(dlg());
    expect(await ui.css("#d", "display")).toBe("none");
    expect(await ui.box("#d")).toMatchObject({ w: 0, h: 0 });
  });

  it("aberto: flex em coluna, 560px de largura, raio de 28px, padding de 24px e 16px de espaco", async () => {
    await ui.mount(dlg());
    await show();
    expect(await ui.css("#d", "display")).toBe("flex");
    expect(await ui.css("#d", "flexDirection")).toBe("column");
    expect((await ui.box("#d")).w).toBe(560);
    expect(await ui.css("#d", "borderTopLeftRadius")).toBe("28px");
    expect(await ui.css("#d", "padding")).toBe("24px");
    expect(await ui.css("#d", "rowGap")).toBe("16px");
    expect(await ui.css("#d", "boxShadow")).not.toBe("none");
  });

  it("centralizado na tela", async () => {
    await ui.mount(dlg());
    await show();
    const b = await ui.box("#d");
    const vp = await ui.page.evaluate(() => ({ w: innerWidth, h: innerHeight }));
    expect(b.x + b.w / 2).toBeCloseTo(vp.w / 2, 0);
    expect(b.y + b.h / 2).toBeCloseTo(vp.h / 2, 0);
  });

  it("em tela estreita: deixa 24px de cada lado e nao passa de 560px", async () => {
    await ui.page.setViewportSize({ width: 360, height: 640 });
    await ui.mount(dlg());
    await show();
    expect((await ui.box("#d")).w).toBe(312);
    await ui.page.setViewportSize({ width: 1280, height: 720 });
  });

  it("titulo de 24px, corpo de 14px e acoes em linha no fim", async () => {
    await ui.mount(dlg());
    await show();
    expect(await ui.css("#t", "fontSize")).toBe("24px");
    expect(await ui.css("#t", "fontWeight")).toBe("400");
    expect(await ui.css("#b", "fontSize")).toBe("14px");
    expect(await ui.css("#a", "display")).toBe("flex");
    expect(await ui.css("#a", "justifyContent")).toMatch(/end/);
    expect((await ui.box("#ok")).r).toBeCloseTo((await ui.box("#d")).r - 24, 0);
    expect((await ui.box("#ok")).x).toBeGreaterThan((await ui.box("#cancel")).x);
  });

  it("com icone: icone de 24px na cor do tema e titulo centralizado", async () => {
    await ui.mount(dlg("", `${ICON}<h2 id="t" class="dialog-title">Titulo</h2><div class="dialog-body">x</div>`));
    await show();
    expect(await ui.box("#ic")).toMatchObject({ w: 24, h: 24 });
    expect(await ui.css("#ic", "fill")).toBe(await ui.color("var(--clr-primary)"));
    expect(await ui.css("#t", "textAlign")).toBe("center");
    const d = await ui.box("#d");
    const i = await ui.box("#ic");
    expect(i.x + i.w / 2).toBeCloseTo(d.x + d.w / 2, 0);
  });

  it("sem icone: titulo alinhado ao inicio", async () => {
    await ui.mount(dlg());
    await show();
    expect(["start", "left"]).toContain(await ui.css("#t", "textAlign"));
  });

  it("fundo escurecido (::backdrop) e fundo do dialog na cor do tema bem suave", async () => {
    await ui.mount(dlg());
    await show();
    await ui.page.waitForTimeout(300);
    expect(await ui.pseudo("#d", "::backdrop", "backgroundColor")).not.toBe(transparent);
    expect(await ui.css("#d", "backgroundColor")).not.toBe(transparent);
  });

  it("texto longo: o corpo rola e titulo e acoes continuam visiveis", async () => {
    await ui.mount(dlg("", `<h2 id="t" class="dialog-title">T</h2><div class="dialog-body" id="b">${"linha de texto. ".repeat(600)}</div><div class="dialog-actions" id="a"><button class="btn-text" id="ok">OK</button></div>`));
    await show();
    const d = await ui.box("#d");
    expect(d.h).toBeLessThanOrEqual(720 - 48);
    const s = await ui.page.evaluate(() => {
      const b = document.getElementById("b")!;
      return { scrolls: b.scrollHeight > b.clientHeight, overflowY: getComputedStyle(b).overflowY };
    });
    expect(s).toEqual({ scrolls: true, overflowY: "auto" });
    expect((await ui.box("#a")).b).toBeLessThanOrEqual(d.b);
    expect((await ui.box("#t")).y).toBeGreaterThanOrEqual(d.y);
  });

  it("Esc fecha o dialog nativo", async () => {
    await ui.mount(dlg());
    await show();
    expect(await isOpen()).toBe(true);
    await ui.page.keyboard.press("Escape");
    expect(await isOpen()).toBe(false);
    expect(await ui.css("#d", "display")).toBe("none");
  });

  it("modal: a pagina de tras fica inerte (nao recebe foco) e o foco vai para dentro do dialog", async () => {
    await ui.mount(dlg());
    await show();
    const r = await ui.page.evaluate(() => {
      const outside = document.getElementById("open") as HTMLElement;
      outside.focus();
      return {
        outsideFocused: document.activeElement === outside,
        insideFocus: document.getElementById("d")!.contains(document.activeElement),
      };
    });
    expect(r.outsideFocused).toBe(false);
    await ui.page.keyboard.press("Tab");
    expect(await ui.page.evaluate(() => document.getElementById("d")!.contains(document.activeElement))).toBe(true);
  });

  it("abre sem JS pelo atributo command (quando o navegador suporta)", async () => {
    await ui.mount(`<button id="o" type="button" command="show-modal" commandfor="d">abrir</button>` + dlg().replace('<button id="open" type="button">abrir</button>', ""));
    const supported = await ui.page.evaluate(() => "commandForElement" in HTMLButtonElement.prototype);
    if (!supported) return;
    await ui.page.click("#o");
    expect(await isOpen()).toBe(true);
  });

  it("tela cheia: 100% da tela, sem raio, sem padding e sem sombra", async () => {
    await ui.mount(
      dlg("dialog-full", `<div class="dialog-bar" id="bar"><button class="dialog-close" id="x" aria-label="Fechar"><svg viewBox="0 0 24 24"><path d="M0 0h24v24H0z"/></svg></button><h2 class="dialog-title" id="t">Novo evento</h2><button class="btn-text" id="ok">Salvar</button></div><div class="dialog-body" id="b">Corpo</div>`),
    );
    await show();
    const d = await ui.box("#d");
    const vp = await ui.page.evaluate(() => ({ w: innerWidth, h: innerHeight }));
    expect(d.w).toBe(vp.w);
    expect(d.h).toBe(vp.h);
    expect(await ui.css("#d", "borderTopLeftRadius")).toBe("0px");
    expect(await ui.css("#d", "padding")).toBe("0px");
    expect(await ui.css("#d", "boxShadow")).toBe("none");
  });

  it("tela cheia: barra de 56px, fechar de 48px redondo, titulo de 22px e salvar no fim", async () => {
    await ui.mount(
      dlg("dialog-full", `<div class="dialog-bar" id="bar"><button class="dialog-close" id="x" aria-label="Fechar"><svg viewBox="0 0 24 24"><path d="M0 0h24v24H0z"/></svg></button><h2 class="dialog-title" id="t">Novo evento</h2><button class="btn-text" id="ok">Salvar</button></div><div class="dialog-body" id="b">Corpo</div>`),
    );
    await show();
    expect((await ui.box("#bar")).h).toBe(56);
    expect(await ui.box("#x")).toMatchObject({ w: 48, h: 48 });
    expect(await ui.css("#x", "borderTopLeftRadius")).toBe("50%");
    expect(await ui.css("#t", "fontSize")).toBe("22px");
    expect((await ui.box("#ok")).x).toBeGreaterThan((await ui.box("#t")).x);
    expect(await ui.css("#b", "padding")).toBe("16px 24px 24px");
  });

  it("botao fechar: hover e foco por teclado", async () => {
    await ui.mount(
      dlg("dialog-full", `<div class="dialog-bar"><button class="dialog-close" id="x" aria-label="Fechar">x</button><h2 class="dialog-title" id="t">T</h2></div>`),
    );
    await show();
    await ui.page.mouse.move(600, 400);
    expect(await ui.css("#x", "backgroundColor")).toBe(transparent);
    await ui.hover("#x");
    expect(await ui.css("#x", "backgroundColor")).not.toBe(transparent);
    await ui.focusKey("#x");
    expect(await ui.css("#x", "outlineStyle")).toBe("solid");
    expect(await ui.css("#x", "outlineWidth")).toBe("2px");
  });

  it("variaveis --dialog-width, --dialog-radius, --dialog-pad e --dialog-accent", async () => {
    await ui.mount(dlg("", "", "--dialog-width: 25rem; --dialog-radius: 1rem; --dialog-pad: 2rem; --dialog-accent: rgb(255, 0, 0)").replace('class="dialog-title">', 'class="dialog-title">'));
    await show();
    expect((await ui.box("#d")).w).toBe(400);
    expect(await ui.css("#d", "borderTopLeftRadius")).toBe("16px");
    expect(await ui.css("#d", "padding")).toBe("32px");
  });

  it("utilitario rd-lg vence o raio do componente", async () => {
    await ui.mount(dlg("rd-lg"));
    await show();
    expect(await ui.css("#d", "borderTopLeftRadius")).not.toBe("28px");
  });

  it("escala com o rem (html 24px => 840px, raio 42px, padding 36px, titulo 36px)", async () => {
    await ui.mount(dlg(), { fontSize: "24px" });
    await show();
    expect((await ui.box("#d")).w).toBe(840);
    expect(await ui.css("#d", "borderTopLeftRadius")).toBe("42px");
    expect(await ui.css("#d", "padding")).toBe("36px");
    expect(await ui.css("#t", "fontSize")).toBe("36px");
  });
});