# Lili-CSS

Framework CSS leve, sem dependências, baseado em variáveis CSS.

[![npm](https://img.shields.io/npm/v/lili-css)](https://www.npmjs.com/package/lili-css)
[![license](https://img.shields.io/npm/l/lili-css)](./LICENSE)
[![jsDelivr](https://img.shields.io/jsdelivr/npm/hm/lili-css)](https://www.jsdelivr.com/package/npm/lili-css)

## Sobre o nome

Lili.css leva o apelido da minha filha, que é dinâmica e gosta de ser estilosa. 
Esses dois traços guiam o projeto: um CSS ágil, direto ao ponto, que ajuda a deixar qualquer interface com estilo.

## Instalação

**npm**
```bash
npm i lili-css
```

Depois importe no seu CSS (com um bundler):
```css
@import "lili-css";      /* ou "lili-css/min" */
```

**CDN**
```html
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/lili-css@0.1.0/dist/lili.min.css">

```

## Uso rápido
```html
<button class="btn">Salvar</button>
```

## Personalização
```css
:root {
  --clr-primary: #16a34a;
}
```

## Componentes

| Componente | Classes principais |
| --- | --- |
| Botões | `btn` `btn-filled` `btn-tonal` `btn-elevated` `btn-outlined` `btn-text` |
| Badges | `badge` `badge-dot` |
| Barras | `appbar` `appbar-sticky` |
| Cards | `card` `card-elevated` `card-filled` `card-outlined` |
| Carrossel | `carousel` `carousel-item` |
| Checkbox | `checkbox` `checkbox-field` |
| Chips | `chip` `chip-group` |
| Date picker | `dp` `dp-field` |
| Diálogos | `dialog` `dialog-actions` |
| Divisor | `divider` `divider-vertical` |
| Listas | `list` `list-item` |
| Menus | `menu` `menu-item` |
| Navegação | `drawer` `drawer-item` |
| Radio | `radio` `radio-field` `radio-group` |
| Busca | `search` `search-view` |
| Sliders | `slider` `slider-field` `slider-range` |
| Switch | `switch` `switch-field` |
| Abas | `tabs` `tab` `tab-panel` |
| Campos de texto | `tf` `tf-input` `tf-label` |
| Toolbars | `toolbar` `toolbar-floating` |
| Tooltips | `tooltip` `tooltip-content` |

O comentário no topo de cada arquivo em [`src/components`](./src/components) mostra o HTML, as variações e o JavaScript, quando o componente precisa.

## Utilitários

| Prefixo | Categoria | Exemplo |
| --- | --- | --- |
| `clr-` | Cor do texto (paleta e tema) | `clr-blue-100` `clr-primary` |
| `bg-` | Cor de fundo | `bg-red-100` |
| `bc-`, `bd-` | Cor da borda | `bc-primary` `bd-red-100` |
| `box-` | Box sizing | `box-border` |
| `p-`, `m-`, `gap-` | Espaçamento | `p-4` `m-auto` `gap-2` |
| `w-`, `h-` | Tamanho | `w-auto` `h-auto` |
| `d-` | Exibição | `d-flex` |
| `fd-`, `fwrap-`, `grow-`, `shrink-` | Flexbox | `fd-row` `fwrap-nowrap` |
| `cols-`, `rows-`, `colspan-` | Grid | `cols-1` `colspan-1` |
| `ai-`, `jc-`, `as-` | Alinhamento | `ai-start` `jc-start` |
| `pos-`, `ins-`, `z-` | Posição | `pos-static` `ins-0` |
| `txt-` | Alinhamento do texto | `txt-center` |
| `decor-` | Decoração do texto | `decor-underline` |
| `alter-txt-` | Caixa do texto | `alter-txt-upper` |
| `wrap-` | Quebra de linha | `wrap-on` |
| `txt-over-` | Texto que transborda | `txt-over-clip` |
| `vert-` | Alinhamento vertical | `vert-middle` |
| `ws-` | Espaços em branco | `ws-break-spaces` |
| `wb-` | Quebra de palavra | `wb-normal` |
| `ff-` | Família da fonte | `ff-inter` `ff-roboto` `ff-montserrat` |
| `fs-` | Tamanho da fonte | `fs-base` |
| `fw-` | Peso da fonte | `fw-normal` |
| `lh-` | Altura da linha | `lh-normal` |
| `ls-` | Espaçamento entre letras | `ls-normal` |
| `ti-` | Indentação do parágrafo | `ti-none` `ti-md` |
| `of-`, `ofx-`, `ofy-` | Transbordamento | `of-visible` `ofx-auto` `ofy-hidden` |
| `lst-` | Tipo de lista | `lst-square` |
| `lsp-` | Posição do marcador | `lsp-inside` `lsp-outside` |
| `bw-`, `bstyle-`, `rd-` | Borda e cantos | `bw-0` `rd-0` |
| `ow-`, `ostyle-`, `oc-` | Contorno (outline) | `ow-0` `oc-primary` |
| `shadow-` | Sombra | `shadow-md` |
| `op-` | Opacidade | `op-0` |
| `vsb-` | Visibilidade | `vsb-visible` |
| `cur-`, `ptr-`, `sel-` | Cursor, ponteiro e seleção | `cur-auto` `sel-auto` |
| `tx-`, `ty-`, `rot-`, `scale-` | Transformações | `rot-0` `scale-0` |
| `trn-`, `anim-` | Transições e animações | `trn-none` `anim-spin` |
| `obj-`, `objpos-`, `ar-` | Imagens e proporção | `obj-fill` `ar-auto` |
| `blur-`, `gscale-`, `bdf-` | Filtros | `blur-0` `gscale-0` `bdf-blur-0` |
| `scroll-`, `snap-`, `scrm-`, `scrp-` | Rolagem | `scroll-smooth` `snap-none` |
| `sbar-`, `sbthumb-`, `sbtrack-` | Barra de rolagem | `sbar-auto` `sbthumb-primary` |

```html
<p class="txt-center fw-normal clr-primary">Olá</p>
```

### Estados

Os prefixos `hover:`, `focus:`, `active:` e `disabled:` aplicam a classe só naquele estado:

```html
<div class="hover:shadow-md">Passe o mouse</div>
```

## Desenvolvimento

```bash
npm ci
npx playwright install chromium
npm run build   # gera o dist/
npm test        # build + testes (Vitest e Playwright)
```

## Dúvidas, problemas e sugestões

Encontrou um bug, tem uma dúvida ou quer sugerir algo? 
[Abra uma issue](https://github.com/DenitoJCarvalho/lili-css/issues/new).

Ao reportar um problema, ajuda muito incluir:

- A versão do Lili.css (`0.1.0`, por exemplo)
- O navegador e a versão
- Um trecho de HTML/CSS que reproduza o problema


Ao abrir a issue, o GitHub oferece o modelo de relato de bug.

## Licença
[MIT](./LICENSE) © Dennis J de Carvalho