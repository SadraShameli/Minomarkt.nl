import { DishAvailability } from '@minomarkt/shared/values/catalogue';
import { sampleDish } from '@minomarkt/web/tests/sample-dish';
import { render } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import type { RefusedDish } from '~/features/dish/dish-form';
import {
    closeWindow,
    openWindow,
    readWindow,
    WindowKind,
} from '~/features/dish/open-window';
import { currentQueryClient } from '~/lib/query/query-client';

interface Shown {
    readonly again?: RefusedDish;
    readonly onRefused: (refused: RefusedDish) => void;
    readonly hasStockAlert?: boolean;
}

const { read, shown } = vi.hoisted(() => ({
    read: vi.fn(),
    shown: vi.fn<(props: Shown) => void>(),
}));

vi.mock(
    '~/components/human-check/human-check',
    () => import('@minomarkt/web/tests/stubs/human-check'),
);
vi.mock('~/components/messages', () => ({
    MessageSource: {},
    MessageType: {},
}));
vi.mock('~/features/dish/dish-window', () => ({
    DishWindow: (props: Shown) => {
        shown(props);
        return null;
    },
}));
vi.mock('~/features/dish/order-window', () => ({ OrderWindow: () => null }));
vi.mock('~/features/dish/window-queries', () => ({
    dishWindow: () => ({ queryFn: read, queryKey: ['dish-window'] }),
}));
vi.mock('~/features/menu/menu-now', () => ({
    ItemsNowPlace: ({ children }: { readonly children: ReactNode }) => children,
}));

const REFUSED: RefusedDish = {
    lostGroupId: 'size',
    offIds: ['small'],
    pieces: 2,
    state: { answers: [], isLostSeen: true, lostGroupIds: [], problems: [] },
};

function openDish(): Promise<void> {
    return openWindow({
        address: 'kapsalon',
        kind: WindowKind.Dish,
        opener: null,
    });
}

async function openAndRefuse(before: () => void): Promise<void> {
    await openDish();
    render(readWindow()?.content);
    before();
    shown.mock.lastCall?.[0].onRefused(REFUSED);
    await new Promise((resolve) => {
        setTimeout(resolve, 0);
    });
}

beforeEach(() => {
    read.mockResolvedValue({ dish: sampleDish('kapsalon') });
    window.history.replaceState(null, '', '/menu/');
});

afterEach(() => {
    closeWindow();
    currentQueryClient().clear();
    vi.clearAllMocks();
});

it('opens again with what was chosen after a refusal', async () => {
    await openAndRefuse(closeWindow);
    await vi.waitFor(() => {
        expect(readWindow()?.isOpen).toBe(true);
    });
    render(readWindow()?.content);
    expect(shown.mock.lastCall?.[0].again).toEqual(REFUSED);
});

it('stays closed when the customer went to another page', async () => {
    await openAndRefuse(() => {
        closeWindow();
        window.history.replaceState(null, '', '/winkelmandje/');
    });
    expect(readWindow()?.isOpen).toBe(false);
});

it('asks for a dish once while it is fresh', async () => {
    await openDish();
    await openDish();
    expect(read).toHaveBeenCalledOnce();
});

it('passes on whether the shop sends a message for a sold out dish', async () => {
    read.mockResolvedValue({
        dish: sampleDish('kapsalon', {
            availability: DishAvailability.SoldOut,
        }),
        hasStockAlert: true,
    });
    await openDish();
    render(readWindow()?.content);
    expect(shown.mock.lastCall?.[0].hasStockAlert).toBe(true);
});
