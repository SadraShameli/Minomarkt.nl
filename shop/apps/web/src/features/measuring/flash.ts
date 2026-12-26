import type { CartLine, CartPackage } from '@minomarkt/shared/shapes/cart';
import type { MeasuredItem } from '@minomarkt/shared/shapes/measuring';

import { BrowserEventName } from '@minomarkt/shared/shapes/measuring';
import { ConsentKind } from '@minomarkt/shared/values/people';

import {
    decodeCookie,
    readConsent,
    readCookie,
    runsUntilRefused,
} from '~/features/consent/choice';
import { writeCookie } from '~/features/consent/write-cookie';

import {
    measureAddToCart,
    measureLogin,
    measureReviewSubmit,
    measureSignUp,
} from './events';
import { cartLineItem, cartPackageItem } from './items';
import { isPrivateAddress } from './private-address';

export const FLASH_COOKIE = 'mino_analytics_flash';

const SECONDS_KEPT = 120;
const SEPARATOR = ',';
const ADDED_LINE = /^(.+)\*(\d+)$/;
const CUSTOMER = { isStaff: false };

const SENDERS = new Map<string, () => void>([
    [BrowserEventName.Login, () => measureLogin(CUSTOMER)],
    [BrowserEventName.SignUp, () => measureSignUp(CUSTOMER)],
    [BrowserEventName.ReviewSubmit, () => measureReviewSubmit(CUSTOMER)],
]);

export type FlashEvent =
    | typeof BrowserEventName.Login
    | typeof BrowserEventName.SignUp
    | typeof BrowserEventName.ReviewSubmit;

export type AddedPieces = {
    readonly id: string;
    readonly pieces: number;
};

type CartWithLines = {
    readonly lines: readonly Pick<
        CartLine,
        'googleId' | 'id' | 'name' | 'pieceCents' | 'pieces'
    >[];
    readonly packages: readonly Pick<
        CartPackage,
        'googleId' | 'key' | 'name' | 'pieces' | 'totalCents'
    >[];
};

type Flash = {
    readonly cookies: string;
    readonly isStaff: boolean;
    readonly events: readonly FlashEvent[];
    readonly orderedAgain: readonly AddedPieces[];
};

export type FlashCookie = {
    readonly name: typeof FLASH_COOKIE;
    readonly value: string;
    readonly options: {
        readonly httpOnly: false;
        readonly maxAge: number;
        readonly path: '/';
        readonly sameSite: 'lax';
        readonly secure: true;
    };
};

export function flashCookie(flash: Flash): FlashCookie | null {
    const parts = [
        ...(flash.isStaff ? [] : flash.events),
        ...flash.orderedAgain.map(({ id, pieces }) => `${id}*${pieces}`),
    ];
    const isOpen = runsUntilRefused(
        ConsentKind.Statistics,
        readConsent(flash.cookies),
    );
    if (!isOpen || parts.length === 0) {
        return null;
    }
    return {
        name: FLASH_COOKIE,
        value: parts.join(SEPARATOR),
        options: {
            httpOnly: false,
            maxAge: SECONDS_KEPT,
            path: '/',
            sameSite: 'lax',
            secure: true,
        },
    };
}

function takeParts(isWanted: (part: string) => boolean): string[] {
    if (isPrivateAddress(window.location.href)) {
        return [];
    }
    const value = decodeCookie(readCookie(document.cookie, FLASH_COOKIE) ?? '');
    const parts = value?.split(SEPARATOR).filter(Boolean) ?? [];
    const taken = parts.filter(isWanted);
    if (taken.length > 0) {
        const left = parts.filter((part) => !isWanted(part));
        const seconds = left.length > 0 ? SECONDS_KEPT : 0;
        const kept = encodeURIComponent(left.join(SEPARATOR));
        writeCookie(FLASH_COOKIE, kept, seconds);
    }
    return taken;
}

export function measureFlash(): void {
    for (const name of takeParts((part) => SENDERS.has(part))) {
        SENDERS.get(name)?.();
    }
}

export function measureOrderedAgain(cart: CartWithLines): void {
    const items = takeParts((part) => ADDED_LINE.test(part)).flatMap(
        (part): MeasuredItem[] => {
            const [, id, pieces] = ADDED_LINE.exec(part) ?? [];
            const line = cart.lines.find((entry) => entry.id === id);
            if (line) {
                return [cartLineItem(line, Number(pieces))];
            }
            const ordered = cart.packages.find(({ key }) => key === id);
            return ordered ? [cartPackageItem(ordered, Number(pieces))] : [];
        },
    );
    measureAddToCart(items);
}
