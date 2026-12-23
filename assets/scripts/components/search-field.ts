import { LOADING_CLASS } from '~/scripts/utils';

enum SearchFieldSelector {
    Field = '[data-mino-search-field]',
    Input = '[data-mino-search-field-input]',
    Clear = '[data-mino-search-field-clear]',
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
    if (!field || !input || field.classList.contains(LOADING_CLASS)) {
        return;
    }

    input.value = '';
    input.focus({ preventScroll: true });
    input.dispatchEvent(new Event('input', { bubbles: true }));
}

document.addEventListener('click', clearField);
