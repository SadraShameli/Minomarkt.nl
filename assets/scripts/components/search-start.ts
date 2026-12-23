const SEARCH_SELECTOR =
    '[data-mino-search-suggestions], [data-mino-search-prefetch]';
const APPROACHES = ['pointerover', 'focusin', 'touchstart'] as const;

type Suggestions = typeof import('./search-suggestions');

let suggestions: Promise<Suggestions> | null = null;

async function load(): Promise<Suggestions> {
    const [loaded] = await Promise.all([
        import('./search-suggestions').then((loading) => {
            loading.initSearchSuggestions();

            return loading;
        }),
        import('algoliasearch/lite'),
    ]);

    return loaded;
}

async function prepare({ target }: Event): Promise<void> {
    if (!(target instanceof Element) || !target.closest(SEARCH_SELECTOR)) {
        return;
    }

    try {
        suggestions ??= load();
        (await suggestions).prefetchSuggestions(target);
    } catch (error) {
        suggestions = null;
        console.error('[Mino Search] Suggestions could not be loaded', error);
    }
}

for (const approach of APPROACHES) {
    document.addEventListener(approach, (event) => void prepare(event), {
        passive: true,
    });
}
