import { ListName } from '@minomarkt/shared/shapes/measuring';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
    measureOpenedCard,
    startListsAgain,
    watchCard,
} from '~/features/measuring/list-views';

const { measureSelectItem, measureViewItemList } = vi.hoisted(() => ({
    measureSelectItem: vi.fn(),
    measureViewItemList: vi.fn(),
}));

vi.mock('~/features/measuring/events', () => ({
    measureSelectItem,
    measureViewItemList,
}));

const seen = new Set<Element>();
const stops: (() => void)[] = [];
let tellObserver: (elements: readonly Element[]) => void;

class InventedObserver {
    public constructor(tell: (entries: unknown[]) => void) {
        tellObserver = (elements) =>
            tell(
                elements
                    .filter((element) => seen.has(element))
                    .map((target) => ({ isIntersecting: true, target })),
            );
    }

    public observe(element: Element): void {
        seen.add(element);
    }

    public unobserve(element: Element): void {
        seen.delete(element);
    }
}

vi.stubGlobal('IntersectionObserver', InventedObserver);

function item(googleId: string) {
    return { googleId, name: `Dish ${googleId}`, priceCents: 500, quantity: 1 };
}

function addCard(googleId: string, listName: ListName = ListName.Catalogue) {
    const element = document.createElement('article');
    document.body.append(element);
    stops.push(watchCard(element, { listName, item: item(googleId) }));
    return element;
}

beforeEach(() => {
    vi.useFakeTimers();
});

afterEach(() => {
    for (const stop of stops.splice(0)) {
        stop();
    }
    startListsAgain();
    document.body.replaceChildren();
    vi.clearAllMocks();
    vi.useRealTimers();
});

describe('cards in view', () => {
    it('sends the cards of 400 ms together, with their places', () => {
        const [first, second, third] = [
            addCard('1'),
            addCard('2'),
            addCard('3'),
        ];
        tellObserver([third]);
        vi.advanceTimersByTime(300);
        tellObserver([first]);
        vi.advanceTimersByTime(399);
        expect(measureViewItemList).not.toHaveBeenCalled();
        vi.advanceTimersByTime(1);
        expect(measureViewItemList.mock.calls).toEqual([
            [
                ListName.Catalogue,
                [
                    { ...item('1'), index: 1 },
                    { ...item('3'), index: 3 },
                ],
            ],
        ]);
        tellObserver([second]);
        vi.advanceTimersByTime(400);
        expect(measureViewItemList).toHaveBeenLastCalledWith(
            ListName.Catalogue,
            [{ ...item('2'), index: 2 }],
        );
    });

    it('counts each dish once per list', () => {
        const cards = [
            addCard('1'),
            addCard('1'),
            addCard('1', ListName.Wishlist),
        ];
        tellObserver(cards);
        vi.advanceTimersByTime(400);
        expect(measureViewItemList.mock.calls).toEqual([
            [ListName.Catalogue, [{ ...item('1'), index: 1 }]],
            [ListName.Wishlist, [{ ...item('1'), index: 1 }]],
        ]);
    });

    it('starts a new count, also for a card that stays', () => {
        const card = addCard('1');
        tellObserver([card]);
        vi.advanceTimersByTime(400);
        startListsAgain();
        tellObserver([card]);
        vi.advanceTimersByTime(400);
        expect(measureViewItemList).toHaveBeenCalledTimes(2);
    });

    it('forgets a card that went away in time', () => {
        const card = addCard('1');
        tellObserver([card]);
        stops.pop()?.();
        vi.advanceTimersByTime(400);
        expect(measureViewItemList).not.toHaveBeenCalled();
    });
});

describe('an opened card', () => {
    it('sends the dish with its place', () => {
        addCard('1');
        measureOpenedCard(addCard('2'));
        expect(measureSelectItem.mock.calls).toEqual([
            [ListName.Catalogue, { ...item('2'), index: 2 }],
        ]);
    });

    it('sends nothing for something else', () => {
        measureOpenedCard(document.createElement('article'));
        expect(measureSelectItem).not.toHaveBeenCalled();
    });
});
