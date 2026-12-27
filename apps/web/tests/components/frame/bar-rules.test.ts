import { describe, expect, it } from 'vitest';

import {
    barLinks,
    type BarPlace,
    blockRegion,
    footerRegion,
    nextRetreat,
    placeOfBar,
    RIVAL_LEAVES_AT,
    roomAbove,
    SHORTEST_STAY,
    startRetreat,
    type View,
    WHOLE_SCREEN,
} from '~/components/frame/bar-rules';

const SCREEN = 800;
const FREE: BarPlace = { isFree: true, roomAbove: Infinity };
const PAGES = { menu: '/kaart/', order: '/eten/' };
const DELIVERY = 'https://delivery.example.test/';

function box(top: number, height: number) {
    return { bottom: top + height, height, top };
}

function view(place: number, height = SCREEN): View {
    return { height, held: 0, place };
}

function roomFor(
    regions: readonly (null | ReturnType<typeof footerRegion>)[],
    stay: number = SHORTEST_STAY,
): number {
    return roomAbove(
        regions.filter((region) => region !== null),
        SCREEN,
        stay,
    );
}

function follow(places: readonly number[], bar = FREE, height = SCREEN) {
    const [first = 0, ...rest] = places;
    return rest.reduce(
        (retreat, place) => nextRetreat(retreat, view(place, height), bar),
        startRetreat(view(first, height)),
    );
}

describe('room for the bar', () => {
    it('is gone while a form is in view', () => {
        const form = blockRegion(box(700, 300), SCREEN, RIVAL_LEAVES_AT);
        expect(roomFor([form])).toBe(0);
    });

    it('is there when the form is far away', () => {
        const form = blockRegion(box(3000, 300), SCREEN, RIVAL_LEAVES_AT);
        expect(roomFor([form])).toBe(Infinity);
    });

    it('waits until a low button is wholly in view', () => {
        const button = blockRegion(box(790, 60), SCREEN, RIVAL_LEAVES_AT);
        expect(button?.from).toBe(50);
    });

    it('ends at the footer', () => {
        expect(roomFor([footerRegion(740, SCREEN)])).toBe(0);
        expect(roomFor([footerRegion(2000, SCREEN)])).toBe(Infinity);
    });

    it('is not taken for a short stay between two blocks', () => {
        const regions = [
            { from: -900, to: -10 },
            { from: 300, to: 900 },
        ];
        expect(roomFor(regions)).toBe(0);
        expect(roomFor([{ from: -900, to: -10 }])).toBe(10);
        const wider = [
            { from: -900, to: -10 },
            { from: 600, to: 900 },
        ];
        expect(roomFor(wider)).toBe(10);
        expect(roomFor(wider, WHOLE_SCREEN)).toBe(0);
    });
});

describe('the retreat', () => {
    it('stands at the start and leaves once while reading down', () => {
        expect(follow([0, 200]).isAway).toBe(false);
        expect(follow([0, 200, 400]).isAway).toBe(true);
        expect(follow([0, 200, 400, 2000, 1900, 2500]).isAway).toBe(true);
    });

    it('comes back after a whole screen up, and at the start', () => {
        expect(follow([0, 2000, 1300]).isAway).toBe(true);
        expect(follow([0, 2000, 1200]).isAway).toBe(false);
        expect(follow([0, 500, 0]).isAway).toBe(false);
    });

    it('leaves a button at the start free', () => {
        const covered = { ...FREE, isFree: false };
        expect(follow([0, 0], covered).isAway).toBe(true);
    });

    it('stays away without room', () => {
        const full = { isFree: true, roomAbove: 0 };
        expect(follow([0, 2000, 1000], full).isAway).toBe(true);
    });

    it('leaves sooner on a low screen', () => {
        expect(follow([0, 100, 200], FREE, 390).isAway).toBe(true);
        expect(follow([0, 100, 200]).isAway).toBe(false);
    });

    it('is away on a page that opens halfway', () => {
        expect(startRetreat(view(1500)).isAway).toBe(true);
    });
});

describe('barLinks', () => {
    function textsOf(isOrderingOn: boolean, deliveryUrl: string) {
        return barLinks({
            deliveryUrl,
            isOrderingOn,
            orderText: 'Bestel online',
            pages: PAGES,
            pathname: '/contact/',
        }).map(({ text }) => text);
    }

    it('follows ordering and the link of Thuisbezorgd', () => {
        expect(textsOf(true, DELIVERY)).toEqual([
            'Bestel online',
            'Thuisbezorgd',
        ]);
        expect(textsOf(true, '')).toEqual(['Bestel online']);
        expect(textsOf(false, DELIVERY)).toEqual(['Thuisbezorgd']);
        expect(textsOf(false, '')).toEqual([]);
    });

    it('goes to the dishes on the ordering page', () => {
        const [onPage, elsewhere] = ['/eten/', '/contact/'].map(
            (pathname) =>
                barLinks({
                    deliveryUrl: '',
                    isOrderingOn: true,
                    orderText: 'Bestel online',
                    pages: PAGES,
                    pathname,
                })[0]?.address,
        );
        expect(onPage).toBe('#gerechten');
        expect(elsewhere).toBe('/eten/');
    });

    it.each([
        ['/', 'home'],
        ['/kaart/', 'menu'],
        ['/eten/', 'catalogue'],
        ['/product-category/pizza/', 'catalogue'],
        ['/contact/', 'order_bar'],
    ])('names the place %s', (pathname, place) => {
        expect(placeOfBar(pathname, PAGES)).toBe(place);
    });
});
