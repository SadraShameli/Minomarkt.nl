import { DishAvailability } from '@minomarkt/shared/values/catalogue';
import { sampleDish } from '@minomarkt/web/tests/sample-dish';
import { render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import type { RefusedDish } from '~/features/dish/dish-form';
import {
    closeWindow,
    openWindow,
    readWindow,
    WindowKind,
} from '~/features/dish/open-window';

interface Shown {
    readonly again?: RefusedDish;
    readonly onRefused: (refused: RefusedDish) => void;
    readonly stockAlert?: ReactNode;
}

const { read, shown } = vi.hoisted(() => ({
    read: vi.fn(),
    shown: vi.fn<(props: Shown) => void>(),
}));

vi.mock('~/components/messages', () => ({
    MessageSource: {},
    MessageType: {},
}));
vi.mock('~/features/dish/dish-window', () => ({
    DishWindow: ({ stockAlert, ...props }: Shown) => {
        shown(props);
        return stockAlert;
    },
}));
vi.mock('~/features/dish/order-window', () => ({ OrderWindow: () => null }));
vi.mock('~/features/dish/window-data', () => ({
    dishWindows: { read },
}));
vi.mock('~/features/dish/stock-alert', () => ({
    StockAlert: () => <p>Laat het me weten</p>,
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

it.each([
    ['a dish that is sold out', DishAvailability.SoldOut, true, 1],
    ['a dish that can be ordered', DishAvailability.Available, true, 0],
    ['a shop that sends no message', DishAvailability.SoldOut, false, 0],
])(
    'asks for the address with %s: %s, %s',
    async (_, availability, hasStockAlert, times) => {
        read.mockResolvedValue({
            dish: sampleDish('kapsalon', { availability }),
            hasStockAlert,
        });
        await openDish();
        render(readWindow()?.content);
        expect(screen.queryAllByText('Laat het me weten')).toHaveLength(times);
    },
);
