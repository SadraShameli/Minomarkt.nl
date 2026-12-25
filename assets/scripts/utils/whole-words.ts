const WHOLE_WORDS = '[data-mino-whole-words]';
const LOOSE_END =
    /(?:[\s,;:.]|\s(?:de|een|en|het|in|met|naar|of|op|uit|van|voor))+$/i;
const LEAST_KEPT = 0.6;

const fullTexts = new WeakMap<Element, string>();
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

function shorten(element: Element, words: readonly string[]): void {
    const show = (count: number): string => {
        const kept = words.slice(0, count).join(' ').replace(LOOSE_END, '');
        element.textContent = `${kept}…`;

        return kept;
    };
    let fits = 1;
    let tooMany = words.length;
    while (tooMany - fits > 1) {
        const middle = Math.floor((fits + tooMany) / 2);
        show(middle);
        if (isCutOff(element)) {
            tooMany = middle;
        } else {
            fits = middle;
        }
    }

    const ingredient = words
        .slice(0, fits)
        .findLastIndex((word) => word.endsWith(','));
    show(ingredient + 1 >= fits * LEAST_KEPT ? ingredient + 1 : fits);
}

function fit(element: Element): void {
    const full = fullTexts.get(element) ?? element.textContent?.trim() ?? '';
    fullTexts.set(element, full);
    if (element.textContent !== full) {
        element.textContent = full;
    }
    if (isCutOff(element)) {
        shorten(element, full.split(/\s+/));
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
