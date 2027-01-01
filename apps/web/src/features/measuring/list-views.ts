import type { MeasuredItem } from '@minomarkt/shared/shapes/measuring';
import type { ListName } from '@minomarkt/shared/values/measuring';

import type { ListedItem } from './events';
import { measureSelectItem, measureViewItemList } from './events';

const HALF = 0.5;
const BUNDLE_MS = 400;

export type ListedCard = {
    readonly listName: ListName;
    readonly item: MeasuredItem;
    readonly place?: number;
};

const watched = new Map<Element, ListedCard>();
const counted = new Map<ListName, Set<string>>();
const waiting = new Set<Element>();
let observer: IntersectionObserver | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;

function elementsOf(listName: ListName): Element[] {
    return [...watched]
        .filter(([, card]) => card.listName === listName)
        .map(([element]) => element)
        .toSorted((one, other) =>
            one.compareDocumentPosition(other) &
            Node.DOCUMENT_POSITION_FOLLOWING
                ? -1
                : 1,
        );
}

function countedIn(listName: ListName): Set<string> {
    const dishes = counted.get(listName) ?? new Set<string>();
    counted.set(listName, dishes);
    return dishes;
}

function sendWaiting(): void {
    const listNames = new Set(
        [...waiting].flatMap((element) => watched.get(element)?.listName ?? []),
    );
    for (const listName of listNames) {
        const dishes = countedIn(listName);
        const items: ListedItem[] = [];
        for (const [place, element] of elementsOf(listName).entries()) {
            const card = watched.get(element);
            if (!card || !waiting.has(element)) {
                continue;
            }
            const { item } = card;
            if (dishes.has(item.googleId)) {
                continue;
            }
            dishes.add(item.googleId);
            items.push({
                ...item,
                quantity: 1,
                index: card.place ?? place + 1,
            });
        }
        measureViewItemList(listName, items);
    }
    waiting.clear();
}

function noteInView(entries: readonly IntersectionObserverEntry[]): void {
    for (const { isIntersecting, target } of entries) {
        if (!isIntersecting) {
            continue;
        }
        observer?.unobserve(target);
        waiting.add(target);
        clearTimeout(timer);
        timer = setTimeout(sendWaiting, BUNDLE_MS);
    }
}

function cardObserver(): IntersectionObserver {
    observer ??= new IntersectionObserver(noteInView, { threshold: HALF });
    return observer;
}

export function watchCard(element: Element, card: ListedCard): () => void {
    watched.set(element, card);
    cardObserver().observe(element);
    return () => {
        watched.delete(element);
        waiting.delete(element);
        observer?.unobserve(element);
    };
}

export function startListsAgain(): void {
    counted.clear();
    waiting.clear();
    clearTimeout(timer);
    for (const element of watched.keys()) {
        observer?.unobserve(element);
        observer?.observe(element);
    }
}

export function measureOpenedCard(element: Element): void {
    const card = watched.get(element);
    if (card) {
        measureSelectItem(card.listName, {
            ...card.item,
            quantity: 1,
            index: card.place ?? elementsOf(card.listName).indexOf(element) + 1,
        });
    }
}
