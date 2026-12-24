export type EdgeAbove = (root: HTMLElement) => number;

const REVEALED_CLASS = 'is-revealed';
const ENTER_RATIO = 0.3;
const ENTER_DEPTH = 80;
const ENTER_LIMIT = 0.94;
const PAGE_END = 2;

export class ScrollReveals {
    public constructor(
        private readonly root: HTMLElement,
        private readonly groups: readonly HTMLElement[],
        private readonly liveClass: string,
        private readonly edgeAbove: EdgeAbove = () => 0,
    ) {}

    public start(): void {
        this.root.classList.add(this.liveClass);
        const update = (): void => this.update();
        requestAnimationFrame(update);
        window.addEventListener('scroll', update, { passive: true });
        window.addEventListener('scrollend', update);
        window.addEventListener('resize', update);
        this.root.addEventListener('focusin', ({ target }) => {
            for (const group of this.groups) {
                if (target instanceof Node && group.contains(target)) {
                    group.classList.add(REVEALED_CLASS);
                }
            }
        });
    }

    private update(): void {
        const viewport = window.innerHeight;
        const edge = this.edgeAbove(this.root);
        const isPageEnd =
            window.scrollY + viewport >=
            document.documentElement.scrollHeight - PAGE_END;
        const limit = isPageEnd ? viewport : viewport * ENTER_LIMIT;

        for (const group of this.groups) {
            const { top, bottom, height } = group.getBoundingClientRect();
            const depth = Math.min(height * ENTER_RATIO, ENTER_DEPTH);
            if (bottom - depth > edge && top + depth < limit) {
                group.classList.add(REVEALED_CLASS);
            } else if (bottom < edge || top > viewport) {
                group.classList.remove(REVEALED_CLASS);
            }
        }
    }
}
