enum SearchFieldSelector {
    Field = '[data-mino-search-field]',
    Input = '[data-mino-search-field-input]',
    Clear = '[data-mino-search-field-clear]',
}

export const LETTERS_PROPERTY = '--letters';

function countLetters(input: Element): void {
    if (input instanceof HTMLInputElement) {
        input.style.setProperty(LETTERS_PROPERTY, String(input.value.length));
    }
}

function clearField({ target }: MouseEvent): void {
    const clear =
        target instanceof Element
            ? target.closest(SearchFieldSelector.Clear)
            : null;
    const field = clear?.closest<HTMLElement>(SearchFieldSelector.Field);
    const input = field?.querySelector<HTMLInputElement>(
        SearchFieldSelector.Input,
    );
    if (!input) {
        return;
    }

    input.value = '';
    input.focus({ preventScroll: true });
    input.dispatchEvent(new Event('input', { bubbles: true }));
}

document.addEventListener('click', clearField);
document.addEventListener('input', ({ target }) => {
    if (
        target instanceof Element &&
        target.matches(SearchFieldSelector.Input)
    ) {
        countLetters(target);
    }
});
window.addEventListener('pageshow', () => {
    document
        .querySelectorAll(SearchFieldSelector.Input)
        .forEach((input) => countLetters(input));
});
