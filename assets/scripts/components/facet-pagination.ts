enum FacetPaginationSelector {
    Link = '[data-mino-facet-page]',
    Pager = '[data-mino-catalogue-pager]',
}

export class FacetPagination {
    constructor() {
        document.addEventListener('facetwp-refresh', () =>
            this.disableLegacyPager(),
        );
        this.disableLegacyPager();
        document.addEventListener(
            'click',
            (event) => this.handleClick(event),
            true,
        );
    }

    private disableLegacyPager(): void {
        if (
            !document.querySelector(FacetPaginationSelector.Pager) ||
            !('FWP' in window)
        ) {
            return;
        }

        const runtime = window.FWP;
        if (
            typeof runtime !== 'object' ||
            runtime === null ||
            !('extras' in runtime)
        ) {
            return;
        }

        const extras = runtime.extras;
        if (
            typeof extras === 'object' &&
            extras !== null &&
            'pager' in extras
        ) {
            delete extras.pager;
        }
    }

    private handleClick(event: MouseEvent): void {
        const link =
            event.target instanceof Element
                ? event.target.closest<HTMLAnchorElement>(
                      FacetPaginationSelector.Link,
                  )
                : null;
        if (!link) {
            return;
        }

        if (
            event.button !== 0 ||
            event.altKey ||
            event.ctrlKey ||
            event.metaKey ||
            event.shiftKey
        ) {
            event.stopPropagation();
            return;
        }

        if (!('FWP' in window)) {
            return;
        }

        const runtime = window.FWP;
        if (
            typeof runtime === 'object' &&
            runtime !== null &&
            'loaded' in runtime &&
            runtime.loaded === true &&
            'refresh' in runtime &&
            typeof runtime.refresh === 'function'
        ) {
            event.preventDefault();
        }
    }
}

function init(): void {
    new FacetPagination();
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
} else {
    init();
}
