import type { Plugin } from 'postcss';

enum BrowserUnit {
    Screen = 'em',
    Text = 'rem',
}

const BROWSER_TEXT_SIZE = 16;
const PIXELS = /(?<![\w#.])(\d*\.?\d+)px\b/g;
const SIZE_IN_PIXELS = /(?<![\w#.]|[-+] )(?!0px)\d*\.?\d+px\b/;
const TEXT_USE = /^(?:font|font-size|line-height)$/;
const WHOLE_VARIABLE = /(?<![-+*/] )var\((--[\w-]+)[^()]*\)(?! ?[-+*/])/g;
const ROUND_BADGE = /^--size-\d+$/;
const TEXT_PROPERTY =
    /^(?:font|font-size|line-height|--(?:line|text)-\d+|--(?:card-title|footer-links-size|large-letter|menu-letter|page-title-size|price-compare|price-line|price-size|text-line|text-size|title-size))$/;

function inBrowserSize(value: string, unit: BrowserUnit): string {
    return value.replace(PIXELS, (_match, pixels: string) => {
        const size = Number(pixels) / BROWSER_TEXT_SIZE;

        return `${String(Number(size.toFixed(5)))}${unit}`;
    });
}

export function browserTextSize(fixed: readonly string[]): Plugin {
    const usedForText = new Set<string>();
    const inPixels = new Set<string>();

    return {
        postcssPlugin: 'mino-browser-text-size',
        OnceExit(root, { result }) {
            const file = result.opts.from ?? '';
            if (fixed.some((folder) => file.includes(folder))) {
                return;
            }
            root.walkDecls(({ prop, value }) => {
                if (TEXT_USE.test(prop)) {
                    for (const [, name] of value.matchAll(WHOLE_VARIABLE)) {
                        usedForText.add(name ?? '');
                    }
                } else if (
                    prop.startsWith('--') &&
                    !TEXT_PROPERTY.test(prop) &&
                    !ROUND_BADGE.test(prop) &&
                    SIZE_IN_PIXELS.test(value)
                ) {
                    inPixels.add(prop);
                }
            });
            const forgotten = [...inPixels].filter((name) =>
                usedForText.has(name),
            );
            if (forgotten.length > 0) {
                throw new Error(
                    `Text size variables missing in TEXT_PROPERTY: ${forgotten.join(', ')}`,
                );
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
