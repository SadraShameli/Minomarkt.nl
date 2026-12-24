import { type EdgeAbove, MOTION_QUERY, ScrollReveals } from '~/scripts/utils';

enum FooterSelector {
    Footer = '[data-mino-footer]',
    Reveal = '[data-mino-footer-reveal]',
}

const LIVE_CLASS = 'mino-footer--live';

export function initFooter(edgeAbove?: EdgeAbove): void {
    const footer = document.querySelector<HTMLElement>(FooterSelector.Footer);
    if (!footer) {
        return;
    }

    if (window.matchMedia(MOTION_QUERY).matches) {
        new ScrollReveals(
            footer,
            Array.from(
                footer.querySelectorAll<HTMLElement>(FooterSelector.Reveal),
            ),
            LIVE_CLASS,
            edgeAbove,
        ).start();
    }
}
