import {
    allowMap,
    emit,
    markBusy,
    Package,
    whenMapAllowed,
    whenNearViewport,
} from '~/scripts/utils';

const MAP_SELECTOR = '.js-google-map';
const SHOW_SELECTOR = '[data-mino-map-show]';

function afterFirstScroll(callback: () => void): void {
    if (window.scrollY > 0) {
        callback();
        return;
    }

    window.addEventListener('scroll', callback, { once: true, passive: true });
}

for (const el of document.querySelectorAll<HTMLElement>(MAP_SELECTOR)) {
    const { apiKey, latitude, longitude, minoMapLayered, zoom } = el.dataset;
    if (!apiKey || !latitude || !longitude || !zoom) {
        continue;
    }

    const show = el.querySelector<HTMLElement>(SHOW_SELECTOR);
    let isStarted = false;
    let isAsked = false;
    const startMap = (): void => {
        if (isStarted) {
            return;
        }
        isStarted = true;
        const release = show ? markBusy(show, Package.Map) : null;
        import('./google-map')
            .then(({ showMap }) => showMap(el, apiKey))
            .catch((error: unknown) => {
                isStarted = false;
                if (isAsked) {
                    emit('mino:part:missing', {});
                }
                console.error('[Mino Map] The map could not be shown', error);
            })
            .finally(() => release?.());
    };
    const loadWhenNear = (): void => whenNearViewport(el, startMap);

    show?.addEventListener('click', () => {
        isAsked = true;
        startMap();
        allowMap();
    });
    whenMapAllowed(() =>
        minoMapLayered === '1'
            ? afterFirstScroll(loadWhenNear)
            : loadWhenNear(),
    );
}
