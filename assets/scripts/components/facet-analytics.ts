import { Ga4Event, pushEvent } from '~/scripts/utils';

enum Facet {
    LoadedEvent = 'facetwp-loaded',
    Search = 'product_search',
    Pagination = 'pagination',
    ResultCount = 'number_of_results',
}

const MIN_TERM_LENGTH = 2;
const IGNORED_FACETS: readonly string[] = [Facet.Pagination, Facet.ResultCount];

let previous: Map<string, string> | null = null;

function selections(): Map<string, string> {
    const runtime: unknown = Reflect.get(window, 'FWP');
    const facets: unknown =
        typeof runtime === 'object' && runtime !== null
            ? Reflect.get(runtime, 'facets')
            : null;
    const result = new Map<string, string>();
    if (typeof facets !== 'object' || facets === null) {
        return result;
    }

    Object.entries(facets).forEach(([name, value]) => {
        const values = Array.isArray(value)
            ? value.map(String)
            : typeof value === 'string' && value !== ''
              ? [value]
              : [];
        if (values.length > 0 && !IGNORED_FACETS.includes(name)) {
            result.set(name, values.join(','));
        }
    });

    return result;
}

function report(name: string, value: string): void {
    if (name !== Facet.Search) {
        pushEvent(Ga4Event.FilterMenu, {
            facet_name: name,
            facet_value: value,
        });

        return;
    }

    const term = value.trim().toLowerCase();
    if (term.length >= MIN_TERM_LENGTH) {
        pushEvent(Ga4Event.Search, { search_term: term });
    }
}

function onLoaded(): void {
    const current = selections();
    const before = previous;
    previous = current;
    if (before === null) {
        return;
    }

    current.forEach((value, name) => {
        if (before.get(name) !== value) {
            report(name, value);
        }
    });
}

document.addEventListener(Facet.LoadedEvent, onLoaded);
window.addEventListener('load', () => {
    previous ??= selections();
});
