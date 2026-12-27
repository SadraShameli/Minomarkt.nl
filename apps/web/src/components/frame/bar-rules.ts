import { DeliveryPlace } from '@minomarkt/shared/shapes/measuring';

import { folders } from '~/lib/routes';

import type { PageAddresses } from './page-addresses';

export interface Region {
    readonly from: number;
    readonly to: number;
}

export interface View {
    readonly height: number;
    readonly held: number;
    readonly place: number;
}

export interface BarPlace {
    readonly isFree: boolean;
    readonly roomAbove: number;
}

export interface Retreat {
    readonly isAway: boolean;
    readonly turn: number;
}

export type BarPages = Pick<PageAddresses, 'menu' | 'order'>;

export interface BarLink {
    readonly address: string;
    readonly isDelivery: boolean;
    readonly text: string;
}

interface Box {
    readonly bottom: number;
    readonly height: number;
    readonly top: number;
}

export const DISHES_ANCHOR = 'gerechten';
export const RIVAL_LEAVES_AT = 0.35;
export const SHORTEST_STAY = 0.6;
export const WHOLE_SCREEN = 1;

const DELIVERY_SERVICE = 'Thuisbezorgd';
const FOOTER_EDGE = 50;
const WHOLE_BELOW = 80;
const OPENING = 0.4;
const READING_ON = 48;
const TOP = 1;
const COMING_BACK = 1;
const ROOM_AHEAD = 0.5;

const CATALOGUE_PAGES: ReadonlySet<string> = new Set([
    folders.allergen,
    folders.diet,
    folders.ingredient,
    folders.category,
    folders.tag,
]);

export function footerRegion(top: number, screenHeight: number): Region {
    return { from: top - (screenHeight - FOOTER_EDGE), to: Infinity };
}

export function blockRegion(
    { bottom, height, top }: Box,
    screenHeight: number,
    leavesAt: number,
): null | Region {
    if (height <= 0) {
        return null;
    }
    const shownFrom = height < WHOLE_BELOW ? height : 0;

    return {
        from: top + shownFrom - screenHeight,
        to: bottom - screenHeight * leavesAt,
    };
}

export function roomAbove(
    regions: readonly Region[],
    screenHeight: number,
    shortestStay: number,
): number {
    const lastAbove = Math.max(
        -Infinity,
        ...regions.filter(({ from }) => from < 0).map(({ to }) => to),
    );
    const firstBelow = Math.min(
        Infinity,
        ...regions.filter(({ from }) => from >= 0).map(({ from }) => from),
    );

    return firstBelow - lastAbove < screenHeight * shortestStay
        ? 0
        : Math.max(0, -lastAbove);
}

export function openingEnd({ height, held }: Omit<View, 'place'>): number {
    return height * OPENING + held;
}

export function startRetreat(view: View): Retreat {
    return { isAway: view.place > openingEnd(view), turn: view.place };
}

function isAtStart({ held, place }: View): boolean {
    return place <= held + TOP;
}

function isBack(
    view: View,
    turn: number,
    { isFree, roomAbove: room }: BarPlace,
): boolean {
    const isUp =
        turn - view.place >= view.height * COMING_BACK &&
        room >= view.height * ROOM_AHEAD;

    return isFree && room > 0 && (isAtStart(view) || isUp);
}

function isLeaving(
    view: View,
    turn: number,
    { isFree, roomAbove: room }: BarPlace,
): boolean {
    const readOn = view.place - turn;
    const isOpening = view.place <= openingEnd(view);
    const isInTheWay =
        !isFree && (isAtStart(view) || (isOpening && readOn > 0));

    return room <= 0 || isInTheWay || (!isOpening && readOn > READING_ON);
}

export function nextRetreat(
    { isAway, turn }: Retreat,
    view: View,
    bar: BarPlace,
): Retreat {
    const furthest = isAway
        ? Math.max(turn, view.place)
        : Math.min(turn, view.place);
    const mayTurn = isAway
        ? isBack(view, furthest, bar)
        : isLeaving(view, furthest, bar);

    return mayTurn
        ? { isAway: !isAway, turn: view.place }
        : { isAway, turn: furthest };
}

function partsOf(address: string): string[] {
    return address.split('/').filter(Boolean);
}

export function placeOfBar(pathname: string, pages: BarPages): DeliveryPlace {
    const [first, ...others] = partsOf(pathname);
    if (first === undefined) {
        return DeliveryPlace.Home;
    }
    const path = [first, ...others].join('/');
    const isAt = (address: string): boolean =>
        path === partsOf(address).join('/');
    if (isAt(pages.order)) {
        return DeliveryPlace.Catalogue;
    }
    if (isAt(pages.menu)) {
        return DeliveryPlace.Menu;
    }
    return CATALOGUE_PAGES.has(`/${first}`)
        ? DeliveryPlace.Catalogue
        : DeliveryPlace.OrderBar;
}

export function barLinks({
    deliveryUrl,
    isOrderingOn,
    orderText,
    pages,
    pathname,
}: {
    readonly deliveryUrl: string;
    readonly isOrderingOn: boolean;
    readonly orderText: string;
    readonly pages: BarPages;
    readonly pathname: string;
}): BarLink[] {
    const links: BarLink[] = [];
    if (isOrderingOn) {
        links.push({
            address:
                placeOfBar(pathname, pages) === DeliveryPlace.Catalogue
                    ? `#${DISHES_ANCHOR}`
                    : pages.order,
            isDelivery: false,
            text: orderText,
        });
    }
    if (deliveryUrl !== '') {
        links.push({
            address: deliveryUrl,
            isDelivery: true,
            text: DELIVERY_SERVICE,
        });
    }

    return links;
}
