import { DESKTOP_QUERY } from '~/scripts/utils';

const BAR_SELECTOR = '[data-mino-order-bar]';
const FOOTER_SELECTOR = '.mino-footer';
const HIDDEN_CLASS = 'mino-order-bar--hidden';
const FOOTER_EDGE = 50;

type EdgeAbove = (footer: HTMLElement) => number;

const footerTop: EdgeAbove = (footer) => footer.getBoundingClientRect().top;

export class OrderBar {
    private readonly desktop = window.matchMedia(DESKTOP_QUERY);

    public constructor(
        private readonly bar: HTMLElement,
        private readonly footer: HTMLElement,
        private readonly edgeAbove: EdgeAbove,
    ) {
        const update = (): void => this.update();
        update();
        window.addEventListener('scroll', update, { passive: true });
        window.addEventListener('resize', update);
    }

    private update(): void {
        const hidden =
            this.desktop.matches &&
            this.edgeAbove(this.footer) < window.innerHeight - FOOTER_EDGE;
        this.bar.classList.toggle(HIDDEN_CLASS, hidden);
        this.bar.inert = hidden;
    }
}

export function initOrderBar(edgeAbove: EdgeAbove = footerTop): void {
    const bar = document.querySelector<HTMLElement>(BAR_SELECTOR);
    const footer = document.querySelector<HTMLElement>(FOOTER_SELECTOR);
    if (bar && footer) {
        new OrderBar(bar, footer, edgeAbove);
    }
}
