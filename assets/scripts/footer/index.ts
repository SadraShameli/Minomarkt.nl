import { type EdgeAbove, MOTION_QUERY, ScrollReveals } from '~/scripts/utils';

import { FooterPizza } from './footer-pizza';

enum FooterSelector {
    Footer = '[data-mino-footer]',
    Reveal = '[data-mino-footer-reveal]',
    Roller = '[data-mino-footer-roller]',
    Dish = '[data-mino-footer-dish]',
    Link = '[data-mino-footer-link]',
    Aside = '[data-mino-footer-aside]',
}

const LIVE_CLASS = 'mino-footer--live';

export function initFooter(edgeAbove?: EdgeAbove): void {
    const footer = document.querySelector<HTMLElement>(FooterSelector.Footer);
    if (!footer) {
        return;
    }

    const roller = footer.querySelector<HTMLElement>(FooterSelector.Roller);
    const dish = roller?.querySelector<HTMLElement>(FooterSelector.Dish);
    const aside = footer.querySelector<HTMLElement>(FooterSelector.Aside);
    const links = Array.from(
        footer.querySelectorAll<HTMLElement>(FooterSelector.Link),
    );
    if (roller && dish && aside && links.length > 0) {
        new FooterPizza({ aside, dish, links, roller }).start();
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
