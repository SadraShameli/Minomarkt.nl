import { DESKTOP_QUERY, ScrollRetreat } from '~/scripts/utils';

enum BarSelector {
    Bar = '[data-mino-catering-bar]',
    Start = '[data-mino-catering-start]',
    Request = '[data-mino-catering-request]',
    Footer = '.mino-footer',
}

const HIDDEN_CLASS = 'mino-catering-bar--hidden';

export class CateringBar {
    private readonly desktop = window.matchMedia(DESKTOP_QUERY);

    private readonly inView = new Set<Element>();

    private readonly retreat = new ScrollRetreat();

    private constructor(
        private readonly bar: HTMLElement,
        rivals: readonly Element[],
        private readonly footer: Element | null,
    ) {
        const observer = new IntersectionObserver((entries) => {
            for (const { isIntersecting, target } of entries) {
                if (isIntersecting) {
                    this.inView.add(target);
                } else {
                    this.inView.delete(target);
                }
            }
            this.update();
        });
        for (const rival of rivals) {
            observer.observe(rival);
        }
        if (footer) {
            observer.observe(footer);
        }
        this.desktop.addEventListener('change', () => this.update());
        window.addEventListener('scroll', () => this.update(), {
            passive: true,
        });
    }

    public static mount(root: HTMLElement): void {
        const bar = document.querySelector<HTMLElement>(BarSelector.Bar);
        if (!bar) {
            return;
        }

        const rivals = [BarSelector.Start, BarSelector.Request].flatMap(
            (selector) => root.querySelector(selector) ?? [],
        );
        new CateringBar(
            bar,
            rivals,
            document.querySelector(BarSelector.Footer),
        );
    }

    private update(): void {
        const isAway = this.retreat.read();
        const hasRival = [...this.inView].some(
            (element) => element !== this.footer || this.desktop.matches,
        );
        const hidden =
            (isAway || hasRival) && !this.bar.matches(':focus-within');
        this.bar.classList.toggle(HIDDEN_CLASS, hidden);
        this.bar.inert = hidden;
    }
}
