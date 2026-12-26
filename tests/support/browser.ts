import { afterAll, beforeAll, expect } from "vitest";
import { createServer, type Server } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import type { AddressInfo } from "node:net";
import { chromium, type Browser, type Page } from "playwright";
import { dist } from "./helpers";

const types: Record<string, string> = { ".css": "text/css", ".woff2": "font/woff2", ".html": "text/html" };

const BLANK = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8">
<link rel="stylesheet" href="/lili.css">
<style>*,*::before,*::after{transition:none!important}</style></head><body></body></html>`;

export interface MountOptions {
  dir?: "ltr" | "rtl";
  /** tamanho da fonte do <html>, para testar a escala em rem (ex.: "24px") */
  fontSize?: string;
}

/**
 * Abre o dist/lili.css num Chromium e devolve ferramentas para montar HTML
 * e ler estilos calculados. Use no topo do arquivo de teste.
 *
 *   const ui = useBrowser();
 *   await ui.mount('<span class="badge">3</span>');
 *   expect(await ui.css(".badge", "height")).toBe("16px");
 */
export function useBrowser(options: { viewport?: { width: number; height: number } } = {}) {
  let server: Server;
  let browser: Browser;
  let page: Page;

  beforeAll(async () => {
    server = createServer(async (req, res) => {
      const url = new URL(req.url ?? "/", "http://x");
      if (url.pathname === "/blank.html") {
        res.setHeader("content-type", "text/html");
        return res.end(BLANK);
      }
      try {
        const file = join(dist, normalize(decodeURIComponent(url.pathname)));
        if (!file.startsWith(dist)) throw new Error("fora do dist");
        const body = await readFile(file);
        res.setHeader("content-type", types[extname(file)] ?? "application/octet-stream");
        res.end(body);
      } catch {
        res.statusCode = 404;
        res.end("not found");
      }
    });
    await new Promise<void>((ok) => server.listen(0, "127.0.0.1", ok));
    const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    browser = await chromium.launch();
    page = await browser.newPage({ viewport: options.viewport ?? { width: 1280, height: 800 } });
    await page.goto(`${base}/blank.html`);
  });

  afterAll(async () => {
    await browser?.close();
    await new Promise((ok) => server?.close(ok));
  });

  const api = {
    get page() {
      return page;
    },

    /** troca o conteudo da pagina (e zera foco e mouse) */
    async mount(html: string, o: MountOptions = {}) {
      await page.evaluate(
        ([h, dir, size]) => {
          document.documentElement.dir = dir;
          document.documentElement.style.fontSize = size;
          document.body.innerHTML = h;
          (document.activeElement as HTMLElement | null)?.blur?.();
        },
        [html, o.dir ?? "ltr", o.fontSize ?? ""] as const,
      );
      await page.mouse.move(0, 0);
    },

    /** valor calculado de uma propriedade CSS (ou de uma variavel --x) */
    async css(sel: string, prop: string): Promise<string> {
      return page.evaluate(
        ([s, p]) => {
          const c = getComputedStyle(document.querySelector(s)!);
          return p.startsWith("--") ? c.getPropertyValue(p).trim() : (c as any)[p];
        },
        [sel, prop] as const,
      );
    },

    /** valor calculado de uma propriedade em um pseudo-elemento (::before, ::after) */
    async pseudo(sel: string, pseudo: string, prop: string): Promise<string> {
      return page.evaluate(
        ([s, ps, p]) => (getComputedStyle(document.querySelector(s)!, ps) as any)[p] as string,
        [sel, pseudo, prop] as const,
      );
    },

    /** retangulo do elemento na tela */
    async box(sel: string) {
      return page.evaluate((s) => {
        const r = document.querySelector(s)!.getBoundingClientRect();
        return { x: r.x, y: r.y, w: r.width, h: r.height, r: r.right, b: r.bottom };
      }, sel);
    },

    /** como o navegador serializa uma cor/expressao de cor (ex.: "var(--clr-primary)") */
    async color(expr: string): Promise<string> {
      return page.evaluate((e) => {
        const i = document.createElement("i");
        i.style.color = e;
        document.body.appendChild(i);
        const c = getComputedStyle(i).color;
        i.remove();
        return c;
      }, expr);
    },

    async hover(sel: string) {
      await page.hover(sel);
    },

    /** segura o botao do mouse sobre o elemento durante o callback (estado :active) */
    async pressing<T>(sel: string, fn: () => Promise<T>): Promise<T> {
      await page.hover(sel);
      await page.mouse.down();
      try {
        return await fn();
      } finally {
        await page.mouse.up();
      }
    },

    /** foco como se viesse do teclado (ativa :focus-visible) */
    async focusKey(sel: string) {
      await page.keyboard.press("Shift");
      await page.focus(sel);
      const ok = await page.evaluate((s) => document.querySelector(s)!.matches(":focus-visible"), sel);
      expect(ok, `${sel} nao ficou em :focus-visible`).toBe(true);
    },

    /** cor [r,g,b] do pixel na tela */
    async pixel(x: number, y: number): Promise<[number, number, number]> {
      const png = await page.screenshot({ clip: { x: Math.round(x), y: Math.round(y), width: 1, height: 1 } });
      return page.evaluate(async (b64) => {
        const img = new Image();
        img.src = `data:image/png;base64,${b64}`;
        await img.decode();
        const c = document.createElement("canvas");
        c.width = c.height = 1;
        const g = c.getContext("2d")!;
        g.drawImage(img, 0, 0);
        const d = g.getImageData(0, 0, 1, 1).data;
        return [d[0], d[1], d[2]] as [number, number, number];
      }, png.toString("base64"));
    },
  };
  return api;
}