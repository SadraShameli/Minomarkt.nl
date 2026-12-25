import type { Plugin } from 'postcss';

enum BrowserUnit {
    Screen = 'em',
    Text = 'rem',
}

const BROWSER_TEXT_SIZE = 16;
const PIXELS = /(?<![\w#.])(\d*\.?\d+)px\b/g;
const TEXT_PROPERTY =
    /^(?:font|font-size|line-height|--(?:line|text)-\d+|--(?:card-title|footer-links-size|large-letter|menu-letter|page-title-size|price-compare|price-size|text-line|text-size|title-size))$/;

function inBrowserSize(value: string, unit: BrowserUnit): string {
    return value.replace(PIXELS, (_match, pixels: string) => {
        const size = Number(pixels) / BROWSER_TEXT_SIZE;

        return `${String(Number(size.toFixed(5)))}${unit}`;
    });
}

export function browserTextSize(fixed: readonly string[]): Plugin {
    return {
        postcssPlugin: 'mino-browser-text-size',
        OnceExit(root, { result }) {
            const file = result.opts.from ?? '';
            if (fixed.some((folder) => file.includes(folder))) {
                return;
            }
            root.walkDecls(TEXT_PROPERTY, (declaration) => {
                declaration.value = inBrowserSize(
                    declaration.value,
                    BrowserUnit.Text,
                );
            });
            root.walkAtRules('media', (query) => {
                query.params = inBrowserSize(query.params, BrowserUnit.Screen);
            });
        },
    };
}
