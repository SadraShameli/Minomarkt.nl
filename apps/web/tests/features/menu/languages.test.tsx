import {
    DishAvailability,
    DishLabel,
} from '@minomarkt/shared/values/catalogue';
import { LOCALES } from '@minomarkt/shared/values/locale';
import { ListName } from '@minomarkt/shared/values/measuring';
import { DepositMode } from '@minomarkt/shared/values/order';
import { sampleDish } from '@minomarkt/web/tests/sample-dish';
import { stillActions } from '@minomarkt/web/tests/still-actions';
import { withMessages } from '@minomarkt/web/tests/with-messages';
import { render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { DishCard } from '~/features/menu/dish-card';
import { DishAllergens, DishNotices } from '~/features/menu/dish-notices';
import {
    type OrderActions,
    OrderActionsContext,
} from '~/features/menu/order-actions';
import { PackagePrice, PackageSaving } from '~/features/menu/package-price';
import { messagesIn } from '~/lib/i18n/messages';

vi.mock('next/navigation', () => ({ usePathname: () => '/menu/' }));
vi.mock('~/features/measuring', () => ({
    dishItem: vi.fn(),
    measureOpenedCard: vi.fn(),
    watchCard: () => () => undefined,
}));
vi.mock('~/features/menu/save-dish', () => ({ SaveDish: () => null }));
vi.mock('~/features/menu/visitor', () => ({
    useVisitor: () => ({ conflictsOf: () => ['Gluten'], mayOrder: true }),
}));

const actions: OrderActions = {
    addDish: vi.fn(),
    addDishWithoutScripts: vi.fn(),
    addPackage: vi.fn(),
    amountOf: () => 2,
    changeDish: vi.fn(),
    changePackage: vi.fn(),
    countOf: () => 2,
    isBusy: () => false,
    piecesPerDish: () => new Map(),
    setAmount: vi.fn(),
    totalOf: () => ({ cents: null, isWaiting: false }),
};

describe.each(LOCALES)('in %s', (locale) => {
    const { common } = messagesIn(locale);

    it('a dish card has its words', () => {
        const dish = sampleDish('kapsalon', {
            depositCents: 15,
            labels: [DishLabel.Spicy],
            priceFrom: true,
        });
        const { container } = render(
            withMessages(
                locale,
                <OrderActionsContext value={stillActions(actions)}>
                    <DishCard
                        depositMode={DepositMode.Separate}
                        dish={dish}
                        listName={ListName.Catalogue}
                    />
                </OrderActionsContext>,
            ),
        );
        expect(container.textContent).toContain(common.order.action);
        expect(container.textContent).toContain(common.price.from);
        expect(container.textContent).toContain(common.dish.labels.spicy);
        expect(container.textContent).toContain(common.dish.containsYours);
        expect(container.textContent).not.toContain('{');
    });

    it('a dish says what to avoid and that it is gone', () => {
        const dish = sampleDish('kapsalon', {
            availability: DishAvailability.SoldOut,
        });
        const { container } = render(
            withMessages(
                locale,
                <>
                    <DishNotices dish={dish} />
                    <DishAllergens dish={dish} />
                </>,
            ),
        );
        expect(container.textContent).toContain(common.dish.outOfStock);
        expect(container.textContent).toContain(common.dish.avoided);
        expect(container.textContent).toMatch(/gluten/i);
    });

    it('a package says what it saves', () => {
        const offered = {
            dishesCents: 2200,
            id: 'samen',
            priceCents: 1980,
            requiredCents: 0,
            savingCents: 220,
        };
        const { container } = render(
            withMessages(
                locale,
                <>
                    <PackageSaving offered={offered} />
                    <PackagePrice offered={offered} />
                </>,
            ),
        );
        expect(container.textContent).toContain(common.price.was);
        expect(container.textContent).toMatch(/2[.,]20/);
        expect(container.textContent).not.toContain('{');
    });
});
