import { MOTION_QUERY } from '~/scripts/utils';

import { ENTER_SELECTOR } from './details';
import { EntranceEffect } from './effects';
import { Entrance } from './entrance';
import { onMouseArrival } from './pointer';

const HOLD_ANIMATION = 'mino-entrance-hold';
const VIEW_MARGIN = '0px 0px -9% 0px';
const LONGEST_WAIT = 1400;

const EFFECTS = new Map<string, EntranceEffect>(
    Object.values(EntranceEffect).map((effect) => [effect, effect]),
);

export function entranceOf(
    element: HTMLElement,
    onRest: (entrance: Entrance) => void,
): Entrance | null {
    const effect = EFFECTS.get(element.dataset.minoEnter ?? '');

    return effect === undefined ? null : new Entrance(element, effect, onRest);
}

function isHeld(element: HTMLElement): boolean {
    return element
        .getAnimations()
        .some(
            (animation) =>
                animation instanceof CSSAnimation &&
                animation.animationName === HOLD_ANIMATION,
        );
}

function isInDocumentOrder(first: Entrance, second: Entrance): number {
    return first.element.compareDocumentPosition(second.element) &
        Node.DOCUMENT_POSITION_FOLLOWING
        ? -1
        : 1;
}

export class Entrances {
    private readonly motion = window.matchMedia(MOTION_QUERY);

    private readonly entrances = new Map<Element, Entrance>();

    private readonly queue = new Set<Entrance>();

    private frame = 0;

    private readonly view = this.watch({ rootMargin: VIEW_MARGIN });

    private readonly edgeView = this.watch();

    public constructor(private readonly root: HTMLElement) {}

    public start(): void {
        this.collect();
        new MutationObserver(() => this.collect()).observe(this.root, {
            childList: true,
            subtree: true,
        });
        this.root.addEventListener('focusin', ({ target }) => {
            this.showAround(target);
        });
        onMouseArrival(this.root, ENTER_SELECTOR, (element) => {
            this.entrances.get(element)?.hover();
        });
    }

    public replay(element: Element): void {
        const entrance = this.entrances.get(element);
        if (entrance && !entrance.isWaiting && this.motion.matches) {
            entrance.play(0);
        }
    }

    private watch(options?: IntersectionObserverInit): IntersectionObserver {
        return new IntersectionObserver((entries) => {
            for (const entry of entries) {
                this.see(entry);
            }
        }, options);
    }

    private forgetRemoved(): void {
        for (const [element, entrance] of this.entrances) {
            if (!element.isConnected) {
                this.entrances.delete(element);
                this.queue.delete(entrance);
                this.view.unobserve(element);
                this.edgeView.unobserve(element);
            }
        }
    }

    private collect(): void {
        this.forgetRemoved();
        for (const element of this.root.querySelectorAll<HTMLElement>(
            ENTER_SELECTOR,
        )) {
            if (this.entrances.has(element)) {
                continue;
            }

            const entrance = entranceOf(element, (rested) => {
                this.resetBelow(rested);
            });
            if (!entrance) {
                continue;
            }

            this.entrances.set(element, entrance);
            const { height, top } = element.getBoundingClientRect();
            const isSeen = height > 0 && top < window.innerHeight;
            if (
                (isSeen && !isHeld(element)) ||
                element.contains(document.activeElement)
            ) {
                entrance.show();
            } else {
                entrance.wait();
            }
            (entrance.startsAtEdge ? this.edgeView : this.view).observe(
                element,
            );
        }
    }

    private see({
        boundingClientRect: { bottom, height },
        isIntersecting,
        target,
    }: IntersectionObserverEntry): void {
        const entrance = this.entrances.get(target);
        if (!entrance) {
            return;
        }

        entrance.setInView(isIntersecting);
        if (isIntersecting) {
            if (entrance.isWaiting) {
                this.queue.add(entrance);
                this.frame ||= requestAnimationFrame(() => this.playQueue());
            }
        } else if (height > 0) {
            this.queue.delete(entrance);
            if (bottom <= 0) {
                entrance.show();
            } else {
                this.resetBelow(entrance);
            }
        }
    }

    private resetBelow(entrance: Entrance): void {
        const { height, top } = entrance.element.getBoundingClientRect();
        if (
            height > 0 &&
            top >= window.innerHeight &&
            !entrance.isPlaying &&
            !entrance.isWaiting
        ) {
            entrance.wait();
        }
    }

    private playQueue(): void {
        this.frame = 0;
        const next = [...this.queue].sort(isInDocumentOrder);
        this.queue.clear();
        let delay = 0;
        for (const entrance of next) {
            if (!this.motion.matches) {
                entrance.show();
                continue;
            }
            entrance.play(entrance.isImmediate ? 0 : delay);
            delay = Math.min(delay + entrance.step, LONGEST_WAIT);
        }
    }

    private showAround(target: EventTarget | null): void {
        for (const entrance of this.entrances.values()) {
            if (
                entrance.isWaiting &&
                target instanceof Node &&
                entrance.element.contains(target)
            ) {
                this.queue.delete(entrance);
                entrance.show();
            }
        }
    }
}
