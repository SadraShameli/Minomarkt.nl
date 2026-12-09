enum FacetFocusSelector {
    Toggle = '[data-mino-facet-toggle]',
    Facet = '[data-name][data-type]',
}

export class FacetFocus {
    constructor() {
        document.addEventListener(
            'click',
            (event) => this.retainFocus(event),
            true,
        );
    }

    private retainFocus(event: MouseEvent): void {
        const toggle =
            event.target instanceof Element
                ? event.target.closest<HTMLElement>(FacetFocusSelector.Toggle)
                : null;
        if (!toggle || document.activeElement !== toggle) {
            return;
        }

        const facet = toggle.closest(FacetFocusSelector.Facet);
        requestAnimationFrame(() => {
            if (
                toggle.getClientRects().length !== 0 ||
                (document.activeElement !== toggle &&
                    document.activeElement !== document.body)
            ) {
                return;
            }

            const replacement = Array.from(
                facet?.querySelectorAll<HTMLElement>(
                    FacetFocusSelector.Toggle,
                ) ?? [],
            ).find((element) => element.getClientRects().length > 0);
            replacement?.focus({ preventScroll: true });
        });
    }
}

function init(): void {
    new FacetFocus();
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
} else {
    init();
}
