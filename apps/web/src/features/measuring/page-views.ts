import { PageType } from '@minomarkt/shared/shapes/measuring';

import { Parameter } from '~/lib/parameters';

import { startCheckoutAgain } from './events';
import { startListsAgain } from './list-views';
import { pageTypeOf } from './page-types';
import { isPrivateAddress } from './private-address';

const METHODS = ['pushState', 'replaceState'] as const;

type ChangeAddress = History['pushState'];

interface AddressParts {
    readonly filters: string;
    readonly isNumbered: boolean;
    readonly page: string;
    readonly path: string;
}

let isGuarded = false;

function partsOf(address: string): AddressParts {
    const { origin, pathname, searchParams } = new URL(address);
    const isSearch = pageTypeOf(address) === PageType.Search;
    const isOfPage = (name: string): boolean =>
        name === Parameter.Page || (isSearch && name === Parameter.Word);
    const chosen = (isPage: boolean): string =>
        [...searchParams]
            .filter(([name]) => isOfPage(name) === isPage)
            .map((entry) => entry.join('='))
            .toSorted()
            .join('&');
    return {
        filters: chosen(false),
        isNumbered: searchParams.has(Parameter.Page),
        page: chosen(true),
        path: origin + pathname,
    };
}

export function isSamePage(before: string, after: string): boolean {
    const from = partsOf(before);
    const to = partsOf(after);
    return (
        from.path === to.path &&
        (from.page === to.page ||
            (from.filters !== to.filters && !to.isNumbered))
    );
}

function tellTag(tell: () => void): void {
    try {
        tell();
    } catch (error) {
        reportError(error);
    }
}

function startPageAgain(): void {
    startListsAgain();
    startCheckoutAgain();
}

export function guardPageViews(): void {
    if (isGuarded) {
        return;
    }
    isGuarded = true;
    const { history } = window;
    let address = window.location.href;

    const gateFor = (inner: ChangeAddress) => {
        const outers: ChangeAddress[] = [];
        let isInside = false;
        let isChanged = false;

        const changeOnce = (given: Parameters<ChangeAddress>): void => {
            if (!isChanged) {
                isChanged = true;
                inner(...given);
            }
        };
        const gate: ChangeAddress = (...given) => {
            if (isInside) {
                changeOnce(given);
                return;
            }
            const next = new URL(given[2] ?? address, address).href;
            const isPage = !isSamePage(address, next);
            isInside = true;
            isChanged = false;
            try {
                if (isPage && !isPrivateAddress(next)) {
                    for (const outer of outers) {
                        tellTag(() => outer.apply(history, given));
                    }
                }
                changeOnce(given);
            } finally {
                isInside = false;
                address = window.location.href;
            }
            if (isPage) {
                startPageAgain();
            }
        };
        return { gate, outers };
    };

    for (const method of METHODS) {
        const { gate, outers } = gateFor(history[method].bind(history));
        Object.defineProperty(history, method, {
            configurable: true,
            get: () => gate,
            set: (outer: ChangeAddress) => {
                if (outer !== gate) {
                    outers.push(outer);
                }
            },
        });
    }

    window.addEventListener('popstate', (event) => {
        const before = address;
        address = window.location.href;
        if (address === before) {
            return;
        }
        if (isSamePage(before, address)) {
            event.stopImmediatePropagation();
        } else {
            startPageAgain();
        }
    });
}
