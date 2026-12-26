import { describe, expect, it } from "vitest";
import { useBrowser } from "../support/browser";

const transparent = "rgba(0, 0, 0, 0)";

interface Opts {
  cls?: string;
  attrs?: string;
  style?: string;
  lead?: boolean;
  trail?: boolean;
  area?: boolean;
  support?: string;
}

const tf = (o: Opts = {}) => {
  const input = o.area
    ? `<textarea class="tf-input" id="i" placeholder=" " ${o.attrs ?? ""}></textarea>`
    : `<input class="tf-input" id="i" placeholder=" " ${o.attrs ?? ""}>`;
  return `
  <div style="padding:40px">
    <div style="width:300px">
      <div class="tf ${o.cls ?? ""}" id="t" style="${o.style ?? ""}">
        <div class="tf-field" id="f">
          ${o.lead ? '<span class="tf-lead" id="lead">★</span>' : ""}
          ${input}
          <label class="tf-label" id="l" for="i">Nome</label>
          ${o.trail ? '<span class="tf-trail" id="trail">✕</span>' : ""}
        </div>
        <p class="tf-support" id="s">
          <span>${o.support ?? "Ajuda"}</span>
          <span class="tf-count" id="c">0/20</span>
        </p>
        </div>
      </div>
    </div>
  </div>`;
};

describe("Componente Text field", () => {
  const ui = useBrowser();
  const away = () => ui.page.mouse.move(1270, 790);
  const primary = () => ui.color("var(--clr-primary)");
  const danger = () => ui.color("oklch(52% 0.2 27)");
  const grey = (pct = 38) => ui.color(`color-mix(in oklab, CanvasText ${pct}%, transparent)`);
  const line = () => ui.css("#f", "borderBottomColor");
  /** posicao do label em relacao ao campo, e tamanho da fonte */
  const label = async () => {
    const f = await ui.box("#f");
    const l = await ui.box("#l");
    return { x: l.x - f.x, y: l.y - f.y, size: await ui.css("#l", "fontSize") };
  };

  it("preenchido: 56px, largura toda, linha de 1px embaixo e cantos so em cima", async () => {
    await ui.mount(tf());
    expect(await ui.box("#f")).toMatchObject({ w: 300, h: 56 });
    expect(await ui.css("#f", "borderBottomWidth")).toBe("1px");
    expect(await ui.css("#f", "borderTopWidth")).toBe("0px");
    expect(await ui.css("#f", "borderTopLeftRadius")).toBe("4px");
    expect(await ui.css("#f", "borderBottomLeftRadius")).toBe("0px");
    expect(await ui.css("#f", "backgroundColor")).not.toBe(transparent);
    expect(await ui.css("#i", "fontSize")).toBe("16px");
  });

  it("vazio: label no lugar do texto; com foco ou valor ele sobe e encolhe", async () => {
    await ui.mount(tf());
    expect(await label()).toEqual({ x: 16, y: 16, size: "16px" });
    await ui.page.focus("#i");
    expect(await label()).toEqual({ x: 16, y: 8, size: "12px" });
    await ui.mount(tf({ attrs: 'value="Ana"' }));
    expect(await label()).toEqual({ x: 16, y: 8, size: "12px" });
  });

  it("tf-float: label levantado mesmo vazio", async () => {
    await ui.mount(tf({ cls: "tf-float", attrs: 'type="date"' }));
    expect(await label()).toEqual({ x: 16, y: 8, size: "12px" });
  });

  it("placeholder so aparece com foco", async () => {
    await ui.mount(tf());
    expect(await ui.pseudo("#i", "::placeholder", "color")).toBe(transparent);
    await ui.page.focus("#i");
    expect(await ui.pseudo("#i", "::placeholder", "color")).not.toBe(transparent);
  });

  it("clicar no label foca o campo e digitar funciona", async () => {
    await ui.mount(tf());
    await ui.page.click("#f");
    await ui.page.keyboard.type("Ana");
    expect(await ui.page.$eval("#i", (e) => (e as HTMLInputElement).value)).toBe("Ana");
  });

  it("foco: linha, label e cursor na cor do tema, com linha reforcada", async () => {
    await ui.mount(tf());
    await ui.page.focus("#i");
    expect(await line()).toBe(await primary());
    expect(await ui.css("#l", "color")).toBe(await primary());
    expect(await ui.css("#i", "caretColor")).toBe(await primary());
    expect(await ui.css("#f", "boxShadow")).toContain("inset");
  });

  it("hover escurece a linha e o fundo", async () => {
    await ui.mount(tf());
    await away();
    const antes = [await line(), await ui.css("#f", "backgroundColor")];
    await ui.hover("#f");
    expect(await line()).toBe(await ui.color("CanvasText"));
    expect(await ui.css("#f", "backgroundColor")).not.toBe(antes[1]);
  });

  it("contorno: borda de 1px nos quatro lados, fundo transparente e label cortando a borda", async () => {
    await ui.mount(tf({ cls: "tf-outlined" }));
    expect(await ui.css("#f", "borderTopWidth")).toBe("1px");
    expect(await ui.css("#f", "borderBottomLeftRadius")).toBe("4px");
    expect(await ui.css("#f", "backgroundColor")).toBe(transparent);
    expect((await ui.box("#f")).h).toBe(56); // as bordas ficam dentro
    await ui.page.focus("#i");
    const l = await label();
    expect(l.y).toBeLessThan(0);
    expect(await ui.css("#l", "backgroundColor")).toBe(await ui.color("Canvas"));
    expect(await ui.css("#f", "borderTopColor")).toBe(await primary());
  });

  it.each(["ltr", "rtl"] as const)("%s: icones nas pontas e label depois do icone inicial", async (dir) => {
    await ui.mount(tf({ lead: true, trail: true }), { dir });
    const f = await ui.box("#f");
    const lead = await ui.box("#lead");
    const trail = await ui.box("#trail");
    const l = await ui.box("#l");
    expect([lead.w, lead.h, trail.w, trail.h]).toEqual([24, 24, 24, 24]);
    if (dir === "ltr") {
      expect(lead.x - f.x).toBe(16);
      expect(f.r - trail.r).toBe(16);
      expect(l.x - f.x).toBe(56);
    } else {
      expect(f.r - lead.r).toBe(16);
      expect(trail.x - f.x).toBe(16);
      expect(f.r - l.r).toBe(56);
    }
  });

  it("contorno com icone: o label levantado volta para 16px do inicio", async () => {
    await ui.mount(tf({ cls: "tf-outlined", lead: true, attrs: 'value="Ana"' }));
    // 1px de borda + 16px - 4px de margem (o padding do label cobre a borda)
    expect((await label()).x).toBe(13);
  });

  it("textarea: pelo menos 120px, redimensiona na vertical e o label levanta", async () => {
    await ui.mount(tf({ area: true }));
    expect((await ui.box("#i")).h).toBeGreaterThanOrEqual(120);
    expect(await ui.css("#i", "resize")).toBe("vertical");
    expect(await label()).toEqual({ x: 16, y: 16, size: "16px" });
    await ui.page.focus("#i");
    expect(await label()).toEqual({ x: 16, y: 8, size: "12px" });
  });

  it("texto de apoio de 12px com o contador no fim", async () => {
    await ui.mount(tf());
    expect(await ui.css("#s", "fontSize")).toBe("12px");
    expect((await ui.box("#s")).r - (await ui.box("#c")).r).toBe(16);
  });

  it.each([
    ["classe tf-error", { cls: "tf-error" }],
    ["aria-invalid", { attrs: 'aria-invalid="true"' }],
  ])("erro por %s: linha, label, apoio e icone final vermelhos, com e sem foco", async (_, o) => {
    await ui.mount(tf({ ...o, trail: true }));
    const vermelho = await danger();
    for (const focar of [false, true]) {
      if (focar) await ui.page.focus("#i");
      expect(await line()).toBe(vermelho);
      expect(await ui.css("#l", "color")).toBe(vermelho);
      expect(await ui.css("#s", "color")).toBe(vermelho);
      expect(await ui.css("#trail", "color")).toBe(vermelho);
    }
  });

  it("erro por validacao nativa (:user-invalid), so depois de o usuario sair do campo", async () => {
    await ui.mount(tf({ attrs: 'type="email"', trail: true }));
    const vermelho = await danger();
    await ui.page.click("#i");
    await ui.page.keyboard.type("abc");
    await ui.page.keyboard.press("Tab");
    await away();
    expect(await line()).toBe(vermelho);
    expect(await ui.css("#s", "color")).toBe(vermelho);
    expect(await ui.css("#trail", "color")).toBe(vermelho);
  });

  it.each([
    ["normal", {}],
    ["com aria-invalid", { attrs: 'disabled aria-invalid="true"' }],
    ["com tf-error", { cls: "tf-error" }],
    ["contorno", { cls: "tf-outlined" }],
    ["contorno com aria-invalid", { cls: "tf-outlined", attrs: 'disabled aria-invalid="true"' }],
  ] as [string, Opts][])("desabilitado (%s): cinza, not-allowed, sem vermelho", async (_, o) => {
    await ui.mount(tf({ attrs: "disabled", ...o, trail: true }));
    const cinza = await grey();
    expect(await ui.css("#l", "color")).toBe(cinza);
    expect(await ui.css("#s", "color")).toBe(cinza);
    expect(await ui.css("#trail", "color")).toBe(cinza);
    expect(await line()).toBe(o.cls === "tf-outlined" ? await grey(12) : cinza);
    expect(await ui.css("#i", "cursor")).toBe("not-allowed");
  });

  it("--tf-accent e --tf-error trocam as cores", async () => {
    // as variaveis sao declaradas no proprio .tf, entao vao no style dele
    await ui.mount(tf({ style: "--tf-accent: rgb(0, 128, 0)" }));
    await ui.page.focus("#i");
    expect(await line()).toBe("rgb(0, 128, 0)");
    await ui.mount(tf({ cls: "tf-error", style: "--tf-error: rgb(128, 0, 128)" }));
    expect(await line()).toBe("rgb(128, 0, 128)");
  });

  it("uma utility vence o componente (d-none)", async () => {
    await ui.mount(tf({ cls: "d-none" }));
    expect(await ui.css("#t", "display")).toBe("none");
  });

  it("escala com o rem (html 24px => campo de 84px, texto de 24px, icone de 36px)", async () => {
    await ui.mount(tf({ lead: true }), { fontSize: "24px" });
    expect((await ui.box("#f")).h).toBe(84);
    expect(await ui.css("#i", "fontSize")).toBe("24px");
    expect((await ui.box("#lead")).w).toBe(36);
  });
});