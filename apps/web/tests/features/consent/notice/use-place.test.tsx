import { PageType } from '@minomarkt/shared/values/measuring';
import { describe, expect, it, vi } from 'vitest';

import {
    isWindowOpen,
    standsBesideOrder,
} from '~/features/consent/notice/use-place';

vi.mock('~/features/measuring', () => ({ currentPageType: vi.fn() }));

const FILLED = 'mino_cart_size=2.invented';

describe('the side of the notice', () => {
    it.each([
        [PageType.Product, '', true],
        [PageType.Bundle, '', true],
        [PageType.Cart, FILLED, true],
        [PageType.Checkout, FILLED, true],
        [PageType.Cart, '', false],
        [PageType.Cart, 'mino_cart_size=0.invented', false],
        [PageType.Home, FILLED, false],
        [PageType.Bundles, FILLED, false],
    ])('on %s with the cookie "%s"', (page, cookies, isBeside) => {
        expect(standsBesideOrder(page, cookies)).toBe(isBeside);
    });
});

it('an open window counts, not one of a page that was left', () => {
    document.body.innerHTML =
        '<div role="alertdialog" data-open="">Weggaan?</div>';
    expect(isWindowOpen()).toBe(true);
    document
        .querySelector<HTMLElement>('[role="alertdialog"]')
        ?.style.setProperty('display', 'none', 'important');
    expect(isWindowOpen()).toBe(false);
    document.body.replaceChildren();
});
