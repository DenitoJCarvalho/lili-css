import { describe, expect, it } from "vitest";
import { useBrowser } from "../support/browser";

const trigger = `<button id="b" aria-describedby="c" style="width:40px;height:40px">?</button>`;

const tooltip = (cls = "", content = "Favoritar", ccls = "", style = "") =>`
  <div style="padding:200px 300px">
    <span class="tooltip ${cls}" id="t">${trigger}` +
      `<span class="tooltip-content ${ccls}" role="tooltip" id="c" style="${style}">
          ${content}
        </span>
      </span>
  </div>
`;

const rich = (cls = "") =>
  tooltip(
    cls,
    `<span class="tooltip-subhead" id="h">Titulo</span><span class="tooltip-text">
        Texto de apoio com mais detalhes.
      </span>` +
    `<span class="tooltip-actions">
        <a id="link" href="#x">
          Saiba mais
        </a>
      </span>
    `,
    "tooltip-rich",
  );

describe("Componente Tooltip", () => {
  const ui = useBrowser();
  const away = () => ui.page.mouse.move(1270, 790);
  const visibility = () => ui.css("#c", "visibility");
  const show = () => ui.hover("#b");

  /** a pagina de teste desliga as transicoes; aqui elas sao religadas durante o callback */
  const withTransitions = async (fn: () => Promise<void>) => {
    const set = (off: boolean) => ui.page.evaluate((o) => (document.querySelector("style")!.disabled = o), off);
    await set(true);
    try {
      await fn();
    } finally {
      await set(false);
    }
  };

  it("escondido em repouso e sem capturar o mouse", async () => {
    await ui.mount(tooltip());
    await away();
    expect(await visibility()).toBe("hidden");
    expect(await ui.css("#c", "opacity")).toBe("0");
    expect(await ui.css("#c", "pointerEvents")).toBe("none");
  });

  it("hover mostra; tirar o mouse esconde", async () => {
    await ui.mount(tooltip());
    await show();
    expect(await visibility()).toBe("visible");
    expect(await ui.css("#c", "opacity")).toBe("1");
    await away();
    expect(await visibility()).toBe("hidden");
  });

  it("foco por teclado mostra", async () => {
    await ui.mount(tooltip());
    await away();
    await ui.focusKey("#b");
    expect(await visibility()).toBe("visible");
  });

  it("atraso de 400ms no hover, nenhum no foco", async () => {
    await withTransitions(async () => {
      await ui.mount(tooltip());
      await show();
      expect(await ui.css("#c", "transitionDelay")).toBe("0.4s, 0.4s");
      await away();
      await ui.focusKey("#b");
      expect(await ui.css("#c", "transitionDelay")).toBe("0s, 0s");
    });
  });

  it("simples: 12px, respiro de 4x8, raio de 4px e cores invertidas", async () => {
    await ui.mount(tooltip());
    expect(await ui.css("#c", "fontSize")).toBe("12px");
    expect(await ui.css("#c", "padding")).toBe("4px 8px");
    expect(await ui.css("#c", "borderTopLeftRadius")).toBe("4px");
    expect(await ui.css("#c", "backgroundColor")).toBe(await ui.color("CanvasText"));
    expect(await ui.css("#c", "color")).toBe(await ui.color("Canvas"));
  });

  it("texto longo quebra em no maximo 240px", async () => {
    await ui.mount(tooltip("", "palavra ".repeat(30)));
    expect((await ui.box("#c")).w).toBe(240);
  });

  describe.each(["ltr", "rtl"] as const)("posicao (%s)", (dir) => {
    it.each(["", "tooltip-bottom", "tooltip-start", "tooltip-end"])("'%s': a 4px do gatilho e centralizado", async (cls) => {
      await ui.mount(tooltip(cls), { dir });
      const b = await ui.box("#b");
      const c = await ui.box("#c");
      if (cls === "" || cls === "tooltip-bottom") {
        expect(c.x + c.w / 2).toBeCloseTo(b.x + b.w / 2, 0);
        expect(cls ? c.y - b.b : b.y - c.b).toBeCloseTo(4, 0);
      } else {
        expect(c.y + c.h / 2).toBeCloseTo(b.y + b.h / 2, 0);
        const left = (cls === "tooltip-start") === (dir === "ltr");
        expect(left ? b.x - c.r : c.x - b.r).toBeCloseTo(4, 0);
      }
    });
  });

  it("rico: coluna, ate 312px, 14px, raio de 12px e sombra", async () => {
    await ui.mount(rich());
    expect(await ui.css("#c", "flexDirection")).toBe("column");
    expect((await ui.box("#c")).w).toBeLessThanOrEqual(312);
    expect(await ui.css("#c", "fontSize")).toBe("14px");
    expect(await ui.css("#c", "borderTopLeftRadius")).toBe("12px");
    expect(await ui.css("#c", "boxShadow")).not.toBe("none");
    expect(await ui.css("#h", "fontWeight")).toBe("500");
    expect(await ui.css("#link", "color")).toBe(await ui.color("var(--clr-primary)"));
  });

  it("rico: continua aberto quando o mouse atravessa o espaco ate ele", async () => {
    await ui.mount(rich());
    await show();
    const b = await ui.box("#b");
    await ui.page.mouse.move(b.x + b.w / 2, b.y - 2);
    expect(await visibility()).toBe("visible");
    await ui.page.mouse.move(b.x + b.w / 2, b.y - 20);
    expect(await visibility()).toBe("visible");
  });

  it("rico: o link de acao pode ser clicado com o mouse", async () => {
    await ui.mount(rich());
    await ui.page.evaluate(() => {
      (window as any).clicks = 0;
      document.querySelector("#link")!.addEventListener("click", (e) => {
        e.preventDefault();
        (window as any).clicks++;
      });
    });
    await show();
    const l = await ui.box("#link");
    // sobe reto pela ponte e so depois vai para o lado (na diagonal o mouse sairia do tooltip)
    const b = await ui.box("#b");
    await ui.page.mouse.move(b.x + b.w / 2, l.y + l.h / 2, { steps: 10 });
    await ui.page.mouse.move(l.x + l.w / 2, l.y + l.h / 2, { steps: 10 });
    expect(await ui.css("#link", "textDecorationLine")).toBe("underline");
    await ui.page.mouse.down();
    await ui.page.mouse.up();
    expect(await ui.page.evaluate(() => (window as any).clicks)).toBe(1);
  });

  it("rico: Tab leva do gatilho ao link sem fechar", async () => {
    // o atraso de 150ms ao esconder e o que deixa o foco chegar ao link
    await withTransitions(async () => {
      await ui.mount(rich());
      await away();
      await ui.focusKey("#b");
      await ui.page.keyboard.press("Tab");
      expect(await ui.page.evaluate(() => document.activeElement?.id)).toBe("link");
      expect(await visibility()).toBe("visible");
    });
  });

  it("--tooltip-bg e --tooltip-fg trocam as cores", async () => {
    await ui.mount(tooltip("", "A", "", "--tooltip-bg: rgb(0, 128, 0); --tooltip-fg: rgb(255, 255, 0)"));
    expect(await ui.css("#c", "backgroundColor")).toBe("rgb(0, 128, 0)");
    expect(await ui.css("#c", "color")).toBe("rgb(255, 255, 0)");
  });

  it("uma utility vence o componente (d-none)", async () => {
    await ui.mount(tooltip("d-none"));
    expect(await ui.css("#t", "display")).toBe("none");
  });

  it("escala com o rem (html 24px => 18px de texto, 360px de largura maxima, 6px de distancia)", async () => {
    await ui.mount(tooltip("", "palavra ".repeat(30)), { fontSize: "24px" });
    expect(await ui.css("#c", "fontSize")).toBe("18px");
    expect((await ui.box("#c")).w).toBe(360);
    expect((await ui.box("#b")).y - (await ui.box("#c")).b).toBeCloseTo(6, 0);
  });
});