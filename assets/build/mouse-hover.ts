import type { Plugin, Rule } from 'postcss';

const HOVER = ':hover';
const NOT_HOVERED = ':not(:hover)';
const CHOICE_LIST = /:(is|where)\(([^()]*)\)/g;
const MOUSE_QUERY = '(hover: hover) and (pointer: fine)';
const HOVER_FEATURE = 'hover: hover';

function withoutHover(selector: string): string {
    return selector.replace(
        CHOICE_LIST,
        (list: string, name: string, content: string) => {
            const choices = content.split(',');
            const others = choices.filter((choice) => !choice.includes(HOVER));

            return others.length === 0 || others.length === choices.length
                ? list
                : `:${name}(${others.join(',').trim()})`;
        },
    );
}

function isForMouse({ parent }: Rule): boolean {
    return (
        parent?.type === 'atrule' &&
        'params' in parent &&
        String(parent.params).includes(HOVER_FEATURE)
    );
}

export function mouseHover(): Plugin {
    return {
        postcssPlugin: 'mino-mouse-hover',
        Once(root, { AtRule }) {
            const rules: Rule[] = [];
            root.walkRules((rule) => {
                if (rule.selector.includes(HOVER) && !isForMouse(rule)) {
                    rules.push(rule);
                }
            });
            for (const rule of rules) {
                const hovered = rule.selectors.filter((selector) =>
                    selector.includes(HOVER),
                );
                for (const selector of hovered) {
                    if (!selector.replaceAll(NOT_HOVERED, '').includes(HOVER)) {
                        throw rule.error(
                            `"${selector}" must also name what is hovered.`,
                        );
                    }
                }
                const always = rule.selectors
                    .map(withoutHover)
                    .filter((selector) => !selector.includes(HOVER));
                if (always.length > 0) {
                    rule.before(rule.clone({ selectors: always }));
                }
                const forMouse = new AtRule({
                    name: 'media',
                    params: MOUSE_QUERY,
                    source: rule.source,
                });
                forMouse.append(rule.clone({ selectors: hovered }));
                rule.replaceWith(forMouse);
            }
        },
    };
}
