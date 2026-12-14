import type { MinoAnalyticsItem } from '~/scripts/types';

import { Ga4Event, pushEcommerce, readAnalyticsItem } from '~/scripts/utils';

enum ListSelector {
    Card = '[data-mino-analytics-list]',
    Target = 'a[href], [data-mino-quick-view]',
}

enum ListDefault {
    Name = 'other',
}

const VISIBLE_RATIO = 0.5;
const FLUSH_DELAY_MS = 400;

const queued = new Map<string, HTMLElement[]>();
const observed = new WeakSet<HTMLElement>();
const reported = new Set<string>();
let flushTimer: number | undefined;

function listName(card: HTMLElement): string {
    return card.dataset.minoAnalyticsList || ListDefault.Name;
}

function cardsOfList(name: string): HTMLElement[] {
    return Array.from(
        document.querySelectorAll<HTMLElement>(ListSelector.Card),
    ).filter((card) => listName(card) === name);
}

function listItem(card: HTMLElement, index: number): MinoAnalyticsItem | null {
    const item = readAnalyticsItem(card);
    if (item === null) {
        return null;
    }

    return {
        ...item,
        index,
        item_list_name: listName(card),
    };
}

function impressionKey(name: string, item: MinoAnalyticsItem): string {
    return `${name}|${item.item_id}`;
}

function flush(): void {
    flushTimer = undefined;
    queued.forEach((cards, name) => {
        const positions = new Map(
            cardsOfList(name).map((card, position) => [card, position + 1]),
        );
        const items: MinoAnalyticsItem[] = [];
        cards.forEach((card) => {
            const item = listItem(card, positions.get(card) ?? 0);
            if (item === null || reported.has(impressionKey(name, item))) {
                return;
            }

            reported.add(impressionKey(name, item));
            items.push(item);
        });
        if (items.length > 0) {
            pushEcommerce(Ga4Event.ViewItemList, {
                item_list_name: name,
                items,
            });
        }
    });
    queued.clear();
}

function enqueue(card: HTMLElement): void {
    const name = listName(card);
    queued.set(name, [...(queued.get(name) ?? []), card]);
    window.clearTimeout(flushTimer);
    flushTimer = window.setTimeout(flush, FLUSH_DELAY_MS);
}

const impressions = new IntersectionObserver(
    (entries) => {
        entries.forEach((entry) => {
            if (entry.isIntersecting && entry.target instanceof HTMLElement) {
                impressions.unobserve(entry.target);
                enqueue(entry.target);
            }
        });
    },
    { threshold: VISIBLE_RATIO },
);

function observeCard(card: HTMLElement): void {
    if (observed.has(card)) {
        return;
    }

    observed.add(card);
    impressions.observe(card);
}

function scan(root: ParentNode): void {
    root.querySelectorAll<HTMLElement>(ListSelector.Card).forEach(observeCard);
}

function onMutation(records: MutationRecord[]): void {
    records.forEach((record) => {
        record.addedNodes.forEach((node) => {
            if (!(node instanceof HTMLElement)) {
                return;
            }

            if (node.matches(ListSelector.Card)) {
                observeCard(node);
            }
            scan(node);
        });
    });
}

function onClick(event: Event): void {
    const target = event.target;
    if (!(target instanceof Element)) {
        return;
    }

    const card = target.closest<HTMLElement>(ListSelector.Card);
    if (card === null || target.closest(ListSelector.Target) === null) {
        return;
    }

    const item = listItem(card, cardsOfList(listName(card)).indexOf(card) + 1);
    if (item !== null) {
        pushEcommerce(Ga4Event.SelectItem, {
            item_list_name: listName(card),
            items: [item],
        });
    }
}

function init(): void {
    scan(document);
    new MutationObserver(onMutation).observe(document.body, {
        childList: true,
        subtree: true,
    });
    document.addEventListener('click', onClick);
}

if (document.readyState !== 'loading') {
    init();
} else {
    document.addEventListener('DOMContentLoaded', init);
}
