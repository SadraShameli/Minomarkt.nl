import type { LayerStack } from './layers';

enum RevealSelector {
    Item = '[data-mino-reveal]',
    Panel = '[data-mino-panel]',
}

const LIVE_CLASS = 'mino-home--live';
const REVEALED_CLASS = 'is-revealed';
const ENTER_RATIO = 0.5;
const ENTER_DEPTH = 150;
const ENTER_LIMIT = 0.92;

export class Reveals {
    private readonly items: readonly HTMLElement[];

    public constructor(
        private readonly root: HTMLElement,
        private readonly layers: LayerStack,
    ) {
        this.items = Array.from(
            root.querySelectorAll<HTMLElement>(RevealSelector.Item),
        );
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
        for (const item of this.items) {
            const top = this.top(item);
            const height = item.offsetHeight;
            const edge = this.layers.edgeAbove(item);
            const visible =
                Math.min(top + height, viewport * ENTER_LIMIT) -
                Math.max(top, edge);
            if (visible > Math.min(height * ENTER_RATIO, ENTER_DEPTH)) {
                item.classList.add(REVEALED_CLASS);
            } else if (top + height < edge || top > viewport) {
                item.classList.remove(REVEALED_CLASS);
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
