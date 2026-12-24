import type { Stage } from './stage';

import { play } from './timing';

enum MapSelector {
    Pin = '[data-mino-map-pin]',
    Route = '[data-mino-map-route]',
}

const CARD_DURATION = 1000;
const PART_DURATION = 700;
const ROUTE_DELAY = 600;
const PIN_DELAY = 700;

const dropsAt = new WeakMap<HTMLElement, number>();

function dropPin(card: HTMLElement): Animation | null {
    const pin = card.querySelector(MapSelector.Pin);

    return pin
        ? play(pin, [{ opacity: 0, translate: '0 -90px' }], {
              delay: Math.max(0, (dropsAt.get(card) ?? 0) - performance.now()),
              duration: PART_DURATION,
          })
        : null;
}

function dropWhenDrawn(card: HTMLElement): void {
    const observer = new MutationObserver(() => {
        if (dropPin(card)) {
            observer.disconnect();
        }
    });
    observer.observe(card, { childList: true, subtree: true });
}

export function enterMap(card: HTMLElement, delay: number, stage: Stage): void {
    const isFirst = !dropsAt.has(card);
    dropsAt.set(card, performance.now() + delay + PIN_DELAY);
    stage.add(
        play(card, [{ opacity: 0, translate: '0 90px' }], {
            delay,
            duration: CARD_DURATION,
        }),
    );

    const route = card.querySelector(MapSelector.Route);
    if (route) {
        stage.add(
            play(route, [{ opacity: 0, scale: 0.7 }], {
                delay: delay + ROUTE_DELAY,
                duration: PART_DURATION,
            }),
        );
    }

    const drop = dropPin(card);
    if (drop) {
        stage.add(drop);
    } else if (isFirst) {
        dropWhenDrawn(card);
    }
}
