import { entranceOf } from '~/scripts/motion';

import type { LayerStack } from './layers';

enum RevealSelector {
    Entrance = '[data-mino-enter]',
    Held = '[data-mino-held]',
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
const REST_MS = 150;

interface Place {
    height: number;
    isHeld: boolean;
    offset: number;
    panel: HTMLElement | null;
}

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

    private places: readonly Place[] = [];

    private rest = 0;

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
        this.measure();
        const first = this.changes();
        this.root.classList.add(LIVE_CLASS);
        first.forEach((change) => change());
        window.addEventListener('scroll', () => this.scroll(), {
            passive: true,
        });
        window.addEventListener('resize', () => {
            this.measure();
            this.update();
        });
    }

    private scroll(): void {
        if (this.rest === 0) {
            this.measure();
        }
        window.clearTimeout(this.rest);
        this.rest = window.setTimeout(() => {
            this.rest = 0;
        }, REST_MS);
        this.update();
    }

    private measure(): void {
        this.places = this.items.map(({ element }) => {
            const panel = element.closest<HTMLElement>(RevealSelector.Panel);

            return {
                height: element.offsetHeight,
                isHeld: element.closest(RevealSelector.Held) !== null,
                offset: this.offset(element, panel),
                panel,
            };
        });
    }

    private update(): void {
        this.changes().forEach((change) => change());
    }

    private changes(): (() => void)[] {
        const viewport = window.innerHeight;
        const panels = new Map(
            this.places.map(({ panel }) => [panel, { edge: 0, top: 0 }]),
        );
        for (const [panel, view] of panels) {
            if (panel) {
                view.edge = this.layers.edgeAbove(panel);
                view.top = panel.getBoundingClientRect().top;
            }
        }

        return this.items.flatMap(({ element, hide, show }, index) => {
            const place = this.places[index];
            const view = place && panels.get(place.panel);
            if (!view) {
                return [];
            }

            const { edge } = view;
            const { height, isHeld, offset } = place;
            const top = isHeld
                ? element.getBoundingClientRect().top
                : view.top + offset;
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
                return [show];
            }

            if (edge === 0 && top + height <= 0) {
                return [show];
            }

            return top + height < edge || top > viewport ? [hide] : [];
        });
    }

    private offset(item: HTMLElement, panel: HTMLElement | null): number {
        let offset = 0;
        let node: Element | null = item;
        while (node instanceof HTMLElement && node !== panel) {
            offset += node.offsetTop;
            node = node.offsetParent;
        }

        return offset;
    }
}
