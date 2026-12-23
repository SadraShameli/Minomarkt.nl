import { Ga4Event, pushEcommerce, pushEvent } from '~/scripts/utils';

enum Flash {
    Cookie = 'mino_analytics_flash',
    Separator = ',',
}

const FLASH_EVENTS: ReadonlyMap<
    string,
    | typeof Ga4Event.Login
    | typeof Ga4Event.ReviewSubmit
    | typeof Ga4Event.SignUp
> = new Map([
    [Ga4Event.Login, Ga4Event.Login],
    [Ga4Event.ReviewSubmit, Ga4Event.ReviewSubmit],
    [Ga4Event.SignUp, Ga4Event.SignUp],
]);

function readFlash(): string {
    const entry = document.cookie
        .split('; ')
        .find((part) => part.startsWith(`${Flash.Cookie}=`));

    return entry === undefined
        ? ''
        : decodeURIComponent(entry.slice(Flash.Cookie.length + 1));
}

function reportFlash(): void {
    const flash = readFlash();
    if (flash === '') {
        return;
    }

    document.cookie = `${Flash.Cookie}=; Max-Age=0; path=/`;
    flash.split(Flash.Separator).forEach((name) => {
        const { reordered } = window.MinoData.analytics;
        if (name === Ga4Event.AddToCart && reordered) {
            pushEcommerce(Ga4Event.AddToCart, reordered);
        }
        const event = FLASH_EVENTS.get(name);
        if (event !== undefined) {
            pushEvent(event, {});
        }
    });
}

if (document.readyState !== 'loading') {
    reportFlash();
} else {
    document.addEventListener('DOMContentLoaded', reportFlash);
}
