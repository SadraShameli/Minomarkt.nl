import { entranceOf } from '~/scripts/motion';

import type { LayerStack } from './layers';

enum RevealSelector {
    Entrance = '[data-mino-enter]',
    Item = '[data-mino-reveal]',
    Last = '[data-mino-reveal-last]',
    Panel = '[data-mino-panel]',
}

const LIVE_CLASS = 'mino-home--live';
const REVEALED_CLASS = 'is-revealed';
const ENTER_RATIO = 0.5;
const ENTER_DEPTH = 150;
const ENTER_LIMIT = 0.92;
const LAST_EDGE = 0.2;

interface RevealItem {
    element: HTMLElement;
    hide: () => void;
    show: () => void;
}

function revealByClass(element: HTMLElement): RevealItem {
    return {
        element,
        hide: () => element.classList.remove(REVEALED_CLASS),
        show: () => element.classList.add(REVEALED_CLASS),
    };
}

function revealByEntrance(element: HTMLElement): RevealItem[] {
    const entrance = entranceOf(element, () => undefined);
    if (!entrance) {
        return [];
    }

    entrance.wait();

    return [
        {
            element,
            hide: () => {
                if (!entrance.isWaiting) {
                    entrance.wait();
                }
            },
            show: () => {
                if (entrance.isWaiting) {
                    entrance.play(0);
                }
            },
        },
    ];
}

export class Reveals {
    private readonly items: readonly RevealItem[];

    public constructor(
        private readonly root: HTMLElement,
        private readonly layers: LayerStack,
    ) {
        this.items = [
            ...Array.from(
                root.querySelectorAll<HTMLElement>(RevealSelector.Item),
                revealByClass,
            ),
            ...Array.from(
                root.querySelectorAll<HTMLElement>(RevealSelector.Entrance),
            ).flatMap(revealByEntrance),
        ];
    }

    public start(): void {
        this.root.classList.add(LIVE_CLASS);
        const update = (): void => this.update();
        update();
        window.addEventListener('scroll', update, { passive: true });
        window.addEventListener('resize', update);
    }

    private update(): void {
        const viewport = window.innerHeight;
        for (const { element, hide, show } of this.items) {
            const top = this.top(element);
            const height = element.offsetHeight;
            const edge = this.layers.edgeAbove(element);
            const visible =
                Math.min(top + height, viewport * ENTER_LIMIT) -
                Math.max(top, edge);
            const isTooEarly =
                element.matches(RevealSelector.Last) &&
                edge > viewport * LAST_EDGE;
            if (
                !isTooEarly &&
                visible > Math.min(height * ENTER_RATIO, ENTER_DEPTH)
            ) {
                show();
            } else if (top + height < edge || top > viewport) {
                hide();
            }
        }
    }

    private top(item: HTMLElement): number {
        const panel = item.closest<HTMLElement>(RevealSelector.Panel);
        let top = panel?.getBoundingClientRect().top ?? 0;
        let node: Element | null = item;
        while (node instanceof HTMLElement && node !== panel) {
            top += node.offsetTop;
            node = node.offsetParent;
        }

        return top;
    }
}
