import { LIST_LOADED_EVENT } from '~/scripts/listing';
import { Ga4Event, pushEvent } from '~/scripts/utils';

enum BundleFilter {
    Search = '_bundle_search',
    Category = '_bundle_category',
}

const FACETS: Readonly<Record<BundleFilter, string>> = {
    [BundleFilter.Search]: 'bundle_search',
    [BundleFilter.Category]: 'bundle_category',
};

function selections(): Map<BundleFilter, string> {
    const parameters = new URLSearchParams(window.location.search);

    return new Map(
        Object.values(BundleFilter).map((filter) => [
            filter,
            parameters.get(filter) ?? '',
        ]),
    );
}

export function reportFilters(root: HTMLElement): void {
    let before = selections();
    root.addEventListener(LIST_LOADED_EVENT, () => {
        const current = selections();
        for (const [filter, value] of current) {
            if (value !== '' && value !== before.get(filter)) {
                pushEvent(Ga4Event.FilterMenu, {
                    facet_name: FACETS[filter],
                    facet_value: value,
                });
            }
        }
        before = current;
    });
}
