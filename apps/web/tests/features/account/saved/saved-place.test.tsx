import type { DishCard } from '@minomarkt/shared/shapes/catalogue';
import { DepositMode } from '@minomarkt/shared/values/order';
import { WithQuery } from '@minomarkt/web/tests/with-query';
import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { PageOf } from '~/features/account/frame/page-owner';
import { SavedPlace, SavedTiles } from '~/features/account/saved/saved-place';
import { createQueryClient } from '~/lib/query/query-client';

interface Visitor {
    customerId: string | null;
    savedDishIds: string[];
}

const { visitor } = vi.hoisted(() => {
    const signedIn: Visitor = { customerId: 'cus_1', savedDishIds: [] };
    return { visitor: signedIn };
});

vi.mock('~/features/menu', () => ({
    DishCard: ({ dish }: { readonly dish: DishCard }) => (
        <button aria-pressed type="button">
            {dish.id}
        </button>
    ),
    useVisitor: () => visitor,
}));

const client = createQueryClient();
const renew = vi.spyOn(client, 'invalidateQueries');

const IDS = ['one', 'two', 'three'];

function page(dishIds: readonly string[] = IDS) {
    return (
        <WithQuery client={client}>
            <PageOf customerId="cus_1">
                <SavedPlace
                    dishIds={dishIds}
                    empty={<p>Nog leeg</p>}
                    owner="cus_1"
                >
                    <SavedTiles
                        depositMode={DepositMode.Off}
                        dishes={dishIds.map((id) => ({ id }) as DishCard)}
                    />
                </SavedPlace>
            </PageOf>
        </WithQuery>
    );
}

const tileOf = (id: string) => screen.getByText(id).closest('li');

beforeEach(() => {
    vi.clearAllMocks();
    HTMLElement.prototype.scrollIntoView = vi.fn();
    visitor.customerId = 'cus_1';
    visitor.savedDishIds = IDS;
});

describe('SavedPlace', () => {
    it('takes a removed dish away, asks a fresh list and moves the focus', () => {
        const { rerender } = render(page());
        expect(renew).not.toHaveBeenCalled();
        screen.getByText('two').focus();

        visitor.savedDishIds = ['one', 'three'];
        rerender(page());

        expect(tileOf('two')?.hasAttribute('data-leaving')).toBe(true);
        expect(document.activeElement).toBe(screen.getByText('three'));
        expect(renew).toHaveBeenCalledTimes(1);
    });

    it('shows the dish again after undo', () => {
        const { rerender } = render(page());
        visitor.savedDishIds = ['one', 'three'];
        rerender(page());
        visitor.savedDishIds = [...IDS];
        rerender(page());

        expect(tileOf('two')?.hasAttribute('data-leaving')).toBe(false);
    });

    it('shows the empty state after the last one, and the list after undo', () => {
        visitor.savedDishIds = ['one'];
        const { rerender } = render(page(['one']));
        visitor.savedDishIds = [];
        rerender(page(['one']));
        expect(screen.getByText('Nog leeg')).toBeTruthy();

        visitor.savedDishIds = ['one'];
        rerender(page(['one']));
        expect(screen.getByText('one')).toBeTruthy();
    });

    it('does not follow the list of somebody else', () => {
        const { rerender } = render(page());
        visitor.customerId = 'cus_2';
        visitor.savedDishIds = ['one'];
        rerender(page());

        expect(document.querySelector('[data-leaving]')).toBeNull();
        expect(renew).not.toHaveBeenCalled();
    });

    it('takes nothing away while the lists of the visitor are not there', () => {
        visitor.customerId = null;
        visitor.savedDishIds = [];
        const { rerender } = render(page());
        visitor.customerId = 'cus_1';
        visitor.savedDishIds = [...IDS];
        rerender(page());

        expect(document.querySelector('[data-leaving]')).toBeNull();
        expect(renew).not.toHaveBeenCalled();
    });
});
