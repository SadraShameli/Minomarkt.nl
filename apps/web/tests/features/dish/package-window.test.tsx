import { LOCALES } from '@minomarkt/shared/values/locale';
import {
    sampleChoice,
    sampleDish,
    sampleGroup,
    samplePackage,
} from '@minomarkt/web/tests/sample-dish';
import { stillActions } from '@minomarkt/web/tests/still-actions';
import { withMessages } from '@minomarkt/web/tests/with-messages';
import { render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { OrderWindow } from '~/features/dish/order-window';
import { PackageWindow } from '~/features/dish/package-window';
import {
    type OrderActions,
    OrderActionsContext,
} from '~/features/menu/order-actions';
import { messagesIn } from '~/lib/i18n/messages';

vi.mock('next/navigation', () => ({ usePathname: () => '/pakketten/' }));
vi.mock('~/features/measuring', () => ({
    dishItem: vi.fn(),
    measureViewItem: vi.fn(),
}));
vi.mock('~/features/menu/save-dish', () => ({ SaveDish: () => null }));
vi.mock('~/features/menu/visitor', () => ({
    useVisitor: () => ({
        allergens: [],
        conflictsOf: () => [],
        mayOrder: true,
        reload: vi.fn(),
    }),
}));

const actions: OrderActions = {
    addDish: vi.fn(),
    addDishWithoutScripts: vi.fn(),
    addPackage: vi.fn(),
    amountOf: () => 0,
    changeDish: vi.fn(),
    changePackage: vi.fn(),
    countOf: () => 0,
    isBusy: () => false,
    piecesPerDish: () => new Map(),
    setAmount: vi.fn(),
    totalOf: () => ({ cents: null, isWaiting: false }),
};

const DISHES = ['pizza', 'wrap'].map((id) =>
    sampleDish(id, {
        choiceGroups: [
            sampleGroup(`${id}-size`, [
                sampleChoice(`${id}-small`),
                sampleChoice(`${id}-large`),
            ]),
        ],
    }),
);

const OFFERED = samplePackage({
    items: DISHES.map(({ id }, position) => ({
        dishId: id,
        id: `item-${id}`,
        pieces: 1,
        position,
    })),
    priceCents: 1980,
});

beforeEach(() => {
    HTMLElement.prototype.scrollIntoView = vi.fn();
    HTMLElement.prototype.scrollBy = vi.fn();
    vi.stubGlobal('matchMedia', () => ({
        addEventListener: vi.fn(),
        matches: true,
        removeEventListener: vi.fn(),
    }));
});

afterEach(() => {
    vi.unstubAllGlobals();
});

describe('the package window', () => {
    it.each(LOCALES)(
        'measures its hidden steps with the words of %s',
        (locale) => {
            const { common } = messagesIn(locale);
            render(
                withMessages(
                    locale,
                    <OrderActionsContext value={stillActions(actions)}>
                        <OrderWindow isOpen onClose={vi.fn()} opener={null}>
                            <PackageWindow
                                dishes={DISHES}
                                maxItems={99}
                                maxPerDish={99}
                                offered={OFFERED}
                                onDone={vi.fn()}
                                onRefused={vi.fn()}
                                startAt={{ current: null }}
                            />
                        </OrderWindow>
                    </OrderActionsContext>,
                ),
            );
            const window = screen.getByRole('dialog');
            const hidden = [...window.querySelectorAll('[inert]')];
            expect(hidden).toHaveLength(1);
            expect(hidden[0]?.textContent).toContain('wrap');
            expect(hidden[0]?.textContent).toContain(common.window.required);
            expect(window.textContent).toContain(common.window.choosePerDish);
            expect(window.textContent).toContain(common.window.next);
        },
    );
});
