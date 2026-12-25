const WHOLE_WORDS = '[data-mino-whole-words]';
const WORD = /[^ \n\t]+/g;
const INGREDIENT_END = ',';
const LOOSE_END =
    /(?:[\s,;:.]|\s(?:de|een|en|het|in|met|naar|of|op|uit|van|voor))+$/i;
const LEAST_KEPT = 0.6;
const CUT_CLASS = 'mino-cut-text';
const HIDDEN_CLASS = 'visually-hidden';

const widths = new WeakMap<Element, number>();

function isCutOff(element: Element): boolean {
    const text = document.createRange();
    text.selectNodeContents(element);

    return (
        element.scrollHeight > element.clientHeight + 1 ||
        text.getBoundingClientRect().width >
            element.getBoundingClientRect().width
    );
}

function part(className: string, text: string): HTMLElement {
    const element = document.createElement('span');
    element.className = className;
    element.textContent = text;

    return element;
}

function shorten(element: Element, full: string): void {
    const ends = [...full.matchAll(WORD)].map(
        ({ 0: word, index }) => index + word.length,
    );
    const kept = (count: number): string =>
        full.slice(0, ends[count - 1]).replace(LOOSE_END, '');
    let fits = 1;
    let tooMany = ends.length;
    while (tooMany - fits > 1) {
        const middle = Math.floor((fits + tooMany) / 2);
        element.textContent = `${kept(middle)}…`;
        if (isCutOff(element)) {
            tooMany = middle;
        } else {
            fits = middle;
        }
    }

    const ingredients =
        ends
            .slice(0, fits)
            .findLastIndex((end) => full[end - 1] === INGREDIENT_END) + 1;
    const shown = kept(ingredients >= fits * LEAST_KEPT ? ingredients : fits);
    element.replaceChildren(
        part(CUT_CLASS, shown),
        part(HIDDEN_CLASS, full.slice(shown.length)),
    );
}

function fit(element: Element): void {
    const full = element.textContent?.trim() ?? '';
    element.textContent = full;
    if (isCutOff(element)) {
        shorten(element, full);
    }
}

export async function fitWholeWords(root: HTMLElement): Promise<void> {
    await document.fonts.ready;
    const resizes = new ResizeObserver((entries) => {
        for (const { contentRect, target } of entries) {
            if (
                contentRect.width > 0 &&
                widths.get(target) !== contentRect.width
            ) {
                widths.set(target, contentRect.width);
                fit(target);
            }
        }
    });
    const watch = (parent: Element): void => {
        for (const text of parent.querySelectorAll(WHOLE_WORDS)) {
            resizes.observe(text);
        }
    };
    watch(root);
    new MutationObserver((changes) => {
        for (const { addedNodes } of changes) {
            for (const node of addedNodes) {
                if (node instanceof Element) {
                    watch(node);
                }
            }
        }
    }).observe(root, { childList: true, subtree: true });
}
