import { LETTER_SIZE } from './PageCopy';

const HIDDEN_FRAME =
    'height:0;left:0;position:fixed;top:0;visibility:hidden;width:0';
const PSEUDO_ELEMENTS = ['::before', '::after'];
const VARIABLE = /--[\w-]+/g;

function valuesOf(style: CSSStyleDeclaration): Map<string, string> {
    return new Map(
        Array.from(style, (name) => [name, style.getPropertyValue(name)]),
    );
}

export class UsedStyles {
    private static readonly used: string[] = [];

    private static readonly defaults = new Map<string, Map<string, string>>();

    static collect(root: HTMLElement): string[] {
        const elements = [root, ...root.querySelectorAll('*')].filter(
            (element) => element.parentElement?.closest('svg') === null,
        );
        UsedStyles.learnDefaults(elements);

        const candidates = UsedStyles.candidates(root);
        for (const element of elements) {
            const defaults = UsedStyles.defaults.get(element.localName);
            for (const pseudo of [null, ...PSEUDO_ELEMENTS]) {
                const style = getComputedStyle(element, pseudo);
                if (pseudo !== null && style.content === 'none') {
                    continue;
                }
                for (const name of candidates) {
                    if (
                        style.getPropertyValue(name) !==
                        (defaults?.get(name) ?? '')
                    ) {
                        candidates.delete(name);
                        UsedStyles.used.push(name);
                    }
                }
            }
        }

        return UsedStyles.used;
    }

    private static candidates(root: HTMLElement): Set<string> {
        const names = Array.from(getComputedStyle(root)).filter(
            (name) => !name.startsWith('--') && name !== LETTER_SIZE,
        );
        const variables = root.innerHTML.match(VARIABLE) ?? [];
        const used = new Set(UsedStyles.used);

        return new Set(
            [...names, ...variables].filter((name) => !used.has(name)),
        );
    }

    private static learnDefaults(elements: readonly Element[]): void {
        const unknown = new Map(
            elements
                .filter(({ localName }) => !UsedStyles.defaults.has(localName))
                .map((element) => [element.localName, element]),
        );
        if (unknown.size === 0) {
            return;
        }

        const frame = document.createElement('iframe');
        frame.style.cssText = HIDDEN_FRAME;
        document.body.append(frame);
        const page = frame.contentDocument;
        const view = frame.contentWindow;
        if (page && view) {
            for (const [name, { namespaceURI }] of unknown) {
                const probe = page.createElementNS(namespaceURI, name);
                page.body.append(probe);
                UsedStyles.defaults.set(
                    name,
                    valuesOf(view.getComputedStyle(probe)),
                );
                probe.remove();
            }
        }
        frame.remove();
    }
}
