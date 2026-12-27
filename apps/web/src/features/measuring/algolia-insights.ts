import { AlgoliaClick } from '@minomarkt/shared/shapes/measuring';
import { ConsentKind } from '@minomarkt/shared/values/people';
import * as z from 'zod';

import {
    isAllowed,
    readCookie,
    readJsonCookie,
} from '~/features/consent/choice';
import { onConsentChange } from '~/features/consent/consent';
import { writeCookie } from '~/features/consent/write-cookie';

import { isPrivateAddress } from './private-address';

const TOKEN_COOKIE = '_ALGOLIA';
const CLICKS_COOKIE = 'mino_algolia_attribution';
const DAY_SECONDS = 24 * 60 * 60;
const TOKEN_SECONDS = 180 * DAY_SECONDS;
const CLICKS_SECONDS = 14 * DAY_SECONDS;
const MOST_CLICKS = 20;
const LONGEST_COOKIE = 3800;
const TOKEN_START = 'anonymous-';
const VISITOR_TOKEN = /^anonymous-[\w-]{1,190}$/;

const { dishId, listName, queryNumber } = AlgoliaClick.shape;
const KeptClicks = z.array(z.tuple([dishId, queryNumber, listName]));

export type AlgoliaMeasuring = {
    readonly visitorToken: string;
    readonly keepClick: (click: AlgoliaClick) => void;
};

export function readAlgoliaToken(cookies: string): string | null {
    const token = readCookie(cookies, TOKEN_COOKIE);
    return token !== null && VISITOR_TOKEN.test(token) ? token : null;
}

export function readAlgoliaClicks(cookies: string): AlgoliaClick[] {
    const kept = KeptClicks.safeParse(readJsonCookie(cookies, CLICKS_COOKIE));
    return kept.success
        ? kept.data.slice(0, MOST_CLICKS).map(([dish, query, list]) => ({
              dishId: dish,
              queryNumber: query,
              listName: list,
          }))
        : [];
}

function cookieTextOf(clicks: readonly AlgoliaClick[]): string {
    return encodeURIComponent(
        JSON.stringify(
            clicks.map((click) => [
                click.dishId,
                click.queryNumber,
                click.listName,
            ]),
        ),
    );
}

function mayMeasureClicks(): boolean {
    return (
        isAllowed(ConsentKind.Statistics) &&
        !isPrivateAddress(window.location.href)
    );
}

function keepClick(click: AlgoliaClick): void {
    if (!mayMeasureClicks()) {
        return;
    }
    const earlier = readAlgoliaClicks(document.cookie).filter(
        (kept) => kept.dishId !== click.dishId,
    );
    const clicks = [click, ...earlier].slice(0, MOST_CLICKS);
    while (cookieTextOf(clicks).length > LONGEST_COOKIE) {
        clicks.pop();
    }
    writeCookie(CLICKS_COOKIE, cookieTextOf(clicks), CLICKS_SECONDS);
}

function visitorToken(): string | null {
    const known = readAlgoliaToken(document.cookie);
    if (known !== null) {
        return known;
    }
    const token = `${TOKEN_START}${crypto.randomUUID()}`;
    writeCookie(TOKEN_COOKIE, token, TOKEN_SECONDS);
    return readAlgoliaToken(document.cookie);
}

export function algoliaMeasuring(mayLeave: boolean): AlgoliaMeasuring | null {
    const token = mayLeave && mayMeasureClicks() ? visitorToken() : null;
    return token === null ? null : { visitorToken: token, keepClick };
}

export function followAlgoliaMeasuring(
    mayLeave: boolean,
    follow: (measuring: AlgoliaMeasuring | null) => void,
): () => void {
    const tell = (): void => follow(algoliaMeasuring(mayLeave));
    tell();
    return onConsentChange(tell);
}
