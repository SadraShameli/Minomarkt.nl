import { Ga4Event, pushEvent } from '~/scripts/utils';

enum AccountFlash {
    Cookie = 'mino_account_event',
    Separator = ',',
}

const EVENTS: ReadonlyMap<
    string,
    typeof Ga4Event.Login | typeof Ga4Event.SignUp
> = new Map([
    [Ga4Event.Login, Ga4Event.Login],
    [Ga4Event.SignUp, Ga4Event.SignUp],
]);

function readFlash(): string {
    const entry = document.cookie
        .split('; ')
        .find((part) => part.startsWith(`${AccountFlash.Cookie}=`));

    return entry === undefined
        ? ''
        : decodeURIComponent(entry.slice(AccountFlash.Cookie.length + 1));
}

function reportFlash(): void {
    const flash = readFlash();
    if (flash === '') {
        return;
    }

    document.cookie = `${AccountFlash.Cookie}=; Max-Age=0; path=/`;
    flash.split(AccountFlash.Separator).forEach((name) => {
        const event = EVENTS.get(name);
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
