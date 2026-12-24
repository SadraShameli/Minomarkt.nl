import { ToastSource } from '~/scripts/types';
import { cartCount, CartWork, emit, Patience } from '~/scripts/utils';

import { hold } from './form-sender';

function placeOf({ origin, pathname }: HTMLAnchorElement | URL): string {
    return origin + pathname;
}

function isPlain(event: MouseEvent, { target }: HTMLAnchorElement): boolean {
    return (
        event.button === 0 &&
        !event.defaultPrevented &&
        !(event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) &&
        (target === '' || target === '_self')
    );
}

async function isInOrder(): Promise<boolean> {
    let timer = 0;
    const isTooSlow = new Promise<null>((resolve) => {
        timer = window.setTimeout(() => resolve(null), Patience.Usual);
    });
    const isAccepted = await Promise.race([CartWork.settled(), isTooSlow]);
    window.clearTimeout(timer);
    if (isAccepted === null) {
        emit('mino:toast', {
            message: window.MinoData.i18n.tooSlow,
            source: ToastSource.CartChange,
            type: 'error',
        });
    }

    return isAccepted === true;
}

async function follow(link: HTMLAnchorElement): Promise<void> {
    const release = hold(link);
    CartWork.hurry();
    const [, checkout] = window.MinoData.cart.pages;
    const { href } = link;
    const isCheckout =
        checkout !== undefined && placeOf(link) === placeOf(new URL(checkout));
    if ((await isInOrder()) && !(isCheckout && cartCount() === 0)) {
        window.location.assign(href);
    } else {
        release();
    }
}

window.addEventListener('click', (event) => {
    const link =
        event.target instanceof Element
            ? event.target.closest<HTMLAnchorElement>('a[href]')
            : null;
    if (!link || !CartWork.isRunning || !isPlain(event, link)) {
        return;
    }

    const places = window.MinoData.cart.pages.map((page) =>
        placeOf(new URL(page)),
    );
    if (places.includes(placeOf(link))) {
        event.preventDefault();
        void follow(link);
    }
});
