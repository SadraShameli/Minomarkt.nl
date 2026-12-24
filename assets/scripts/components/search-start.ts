import { insightsCode } from '~/scripts/search/insights-code';
import { emit } from '~/scripts/utils';

import { whenQuiet } from './when-quiet';

const SEARCH_SELECTOR =
    '[data-mino-search-suggestions], [data-mino-search-prefetch]';
const APPROACHES = ['pointerover', 'focusin', 'touchstart', 'input'] as const;

type Suggestions = typeof import('./search-suggestions');

let suggestions: Promise<Suggestions> | null = null;

function fetchCode(): Promise<Suggestions> {
    insightsCode()?.catch(() => null);

    return import('./search-suggestions');
}

async function start(): Promise<Suggestions> {
    const [loaded] = await Promise.all([
        fetchCode().then((loading) => {
            loading.initSearchSuggestions();

            return loading;
        }),
        import('algoliasearch/lite'),
    ]);

    return loaded;
}

let isExplained = false;

async function prepare({ target, type }: Event): Promise<void> {
    if (!(target instanceof Element) || !target.closest(SEARCH_SELECTOR)) {
        return;
    }

    try {
        suggestions ??= start();
        (await suggestions).prefetchSuggestions(target);
    } catch (error) {
        suggestions = null;
        if (type === 'input' && !isExplained) {
            isExplained = true;
            emit('mino:part:missing', {});
        }
        console.error('[Mino Search] Suggestions could not be loaded', error);
    }
}

for (const approach of APPROACHES) {
    document.addEventListener(approach, (event) => void prepare(event), {
        passive: true,
    });
}
if (document.querySelector(SEARCH_SELECTOR)) {
    whenQuiet(() => {
        fetchCode().catch(() => null);
    });
}
