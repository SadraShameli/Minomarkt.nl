import { LOADING_CLASS } from '~/scripts/utils';

enum SearchFieldSelector {
    Field = '[data-mino-search-field]',
    Input = '[data-mino-search-field-input]',
    Clear = '[data-mino-search-field-clear]',
    FacetLoading = '[data-mino-search-field-facet-loading]',
    Facet = '[data-mino-search-facet]',
    FacetInput = 'input',
}

enum FacetEvent {
    Refresh = 'facetwp-refresh',
    Loaded = 'facetwp-loaded',
}

interface TypedFacetSearch {
    facet: HTMLElement;
    value: string;
    focused: boolean;
    selectionStart: number | null;
    selectionEnd: number | null;
}

export class SearchField {
    private facetLoading = false;

    private facetToFocus: HTMLElement | null = null;

    private facetsLoaded = false;

    private typedBeforeLoad: TypedFacetSearch[] = [];

    public constructor() {
        document.addEventListener('click', (event) => {
            this.clearField(event);
        });
        document.addEventListener(
            'click',
            (event) => {
                this.clearFacet(event);
            },
            true,
        );
        document.addEventListener('submit', (event) => {
            this.showSubmitLoading(event);
        });
        document.addEventListener(FacetEvent.Refresh, () => {
            if (!this.facetsLoaded) {
                this.captureTypedFacets();
            }
            this.facetLoading = true;
            this.setFacetLoading(true);
        });
        document.addEventListener(FacetEvent.Loaded, () => {
            this.facetLoaded();
        });
    }

    private clearField(event: MouseEvent): void {
        const clear =
            event.target instanceof Element
                ? event.target.closest(SearchFieldSelector.Clear)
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

    private clearFacet(event: MouseEvent): void {
        const target = event.target;
        if (this.facetLoading || !(target instanceof Element)) {
            return;
        }

        const facet = target.closest<HTMLElement>(SearchFieldSelector.Facet);
        const input = facet?.querySelector<HTMLInputElement>(
            SearchFieldSelector.FacetInput,
        );
        if (
            !facet ||
            !input ||
            target === input ||
            input.value === '' ||
            !input.parentElement?.contains(target)
        ) {
            return;
        }

        input.value = '';
        this.facetToFocus = facet;
    }

    private showSubmitLoading(event: SubmitEvent): void {
        if (
            event.defaultPrevented ||
            !(event.target instanceof HTMLFormElement)
        ) {
            return;
        }

        event.target
            .querySelector(SearchFieldSelector.FacetLoading)
            ?.classList.add(LOADING_CLASS);
    }

    private captureTypedFacets(): void {
        this.typedBeforeLoad = Array.from(
            document.querySelectorAll<HTMLElement>(SearchFieldSelector.Facet),
        ).flatMap((facet) => {
            const input = facet.querySelector<HTMLInputElement>(
                SearchFieldSelector.FacetInput,
            );
            if (!input || input.value === input.defaultValue) {
                return [];
            }

            return [
                {
                    facet,
                    value: input.value,
                    focused: document.activeElement === input,
                    selectionStart: input.selectionStart,
                    selectionEnd: input.selectionEnd,
                },
            ];
        });
    }

    private restoreTypedFacets(): void {
        for (const typed of this.typedBeforeLoad) {
            const input = typed.facet.querySelector<HTMLInputElement>(
                SearchFieldSelector.FacetInput,
            );
            if (!input || input.value === typed.value) {
                continue;
            }

            input.value = typed.value;
            if (typed.focused) {
                input.focus({ preventScroll: true });
                input.setSelectionRange(
                    typed.selectionStart,
                    typed.selectionEnd,
                );
            }
            queueMicrotask(() =>
                input.dispatchEvent(
                    new KeyboardEvent('keyup', { bubbles: true }),
                ),
            );
        }
        this.typedBeforeLoad = [];
    }

    private facetLoaded(): void {
        if (!this.facetsLoaded) {
            this.facetsLoaded = true;
            this.restoreTypedFacets();
        }
        this.facetLoading = false;
        this.setFacetLoading(false);
        this.facetToFocus
            ?.querySelector<HTMLInputElement>(SearchFieldSelector.FacetInput)
            ?.focus({ preventScroll: true });
        this.facetToFocus = null;
    }

    private setFacetLoading(loading: boolean): void {
        for (const field of document.querySelectorAll(
            SearchFieldSelector.FacetLoading,
        )) {
            field.classList.toggle(LOADING_CLASS, loading);
        }
    }
}

function initSearchField(): void {
    new SearchField();
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initSearchField);
} else {
    initSearchField();
}
