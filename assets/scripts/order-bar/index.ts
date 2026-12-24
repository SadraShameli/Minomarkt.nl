import { ScrollRetreat } from '~/scripts/utils';

enum BarSelector {
    Bar = '[data-mino-order-bar]',
    Retreating = '[data-mino-bar-retreats]',
    Rival = '[data-mino-bar-rival], main form[data-mino-form-check]',
    Footer = '.mino-footer',
}

const HIDDEN_CLASS = 'mino-order-bar--hidden';
const FOOTER_EDGE = 50;
const RIVAL_VIEW = { rootMargin: '-35% 0px 0px' } as const;

type EdgeAbove = (footer: HTMLElement) => number;

const footerTop: EdgeAbove = (footer) => footer.getBoundingClientRect().top;

export class OrderBar {
    private readonly retreat: ScrollRetreat | null;

    private readonly rivals = new Set<Element>();

    public constructor(
        private readonly bar: HTMLElement,
        private readonly footer: HTMLElement,
        private readonly edgeAbove: EdgeAbove,
        held: HTMLElement | null,
    ) {
        this.retreat = bar.matches(BarSelector.Retreating)
            ? new ScrollRetreat(held)
            : null;
        const update = (): void => this.update();
        update();
        this.watchRivals();
        window.addEventListener('scroll', update, { passive: true });
        window.addEventListener('resize', update);
        window.addEventListener('touchmove', () => this.leaveFocus(), {
            passive: true,
        });
    }

    private watchRivals(): void {
        const observer = new IntersectionObserver((entries) => {
            for (const { isIntersecting, target } of entries) {
                if (isIntersecting) {
                    this.rivals.add(target);
                } else {
                    this.rivals.delete(target);
                }
            }
            this.update();
        }, RIVAL_VIEW);
        document
            .querySelectorAll(BarSelector.Rival)
            .forEach((rival) => observer.observe(rival));
    }

    private leaveFocus(): void {
        const { activeElement } = document;
        if (
            activeElement instanceof HTMLElement &&
            this.bar.contains(activeElement)
        ) {
            activeElement.blur();
        }
    }

    private update(): void {
        const isAway = this.retreat?.read() ?? false;
        const isAtFooter =
            this.edgeAbove(this.footer) < window.innerHeight - FOOTER_EDGE;
        const hidden =
            (isAway || isAtFooter || this.rivals.size > 0) &&
            this.bar.querySelector(':focus-visible') === null;
        this.bar.classList.toggle(HIDDEN_CLASS, hidden);
        this.bar.inert = hidden;
    }
}

export function initOrderBar(
    edgeAbove: EdgeAbove = footerTop,
    held: HTMLElement | null = null,
): void {
    const bar = document.querySelector<HTMLElement>(BarSelector.Bar);
    const footer = document.querySelector<HTMLElement>(BarSelector.Footer);
    if (bar && footer) {
        new OrderBar(bar, footer, edgeAbove, held);
    }
}
