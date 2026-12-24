import { Magnifier } from './magnifier';
import { SearchResults } from './results';
import { typeHints } from './typed-hints';

const INPUT_SELECTOR = '[data-mino-search-field-input]';

function restoreOnReturn(root: HTMLElement, magnifier: Magnifier | null): void {
    window.addEventListener('pageshow', ({ persisted }) => {
        const input = root.querySelector<HTMLInputElement>(INPUT_SELECTOR);
        if (persisted && input && input.value !== input.defaultValue) {
            input.value = input.defaultValue;
            void magnifier?.reset();
        }
    });
}

export function init(root: HTMLElement): void {
    const magnifier = Magnifier.mount(root);
    typeHints(root, magnifier);
    restoreOnReturn(root, magnifier);
    new SearchResults(root);
}
