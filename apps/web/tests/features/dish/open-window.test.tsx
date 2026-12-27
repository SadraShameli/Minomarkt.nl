import { render } from '@testing-library/react';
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
}

const { shown } = vi.hoisted(() => ({
    shown: vi.fn<(props: Shown) => void>(),
}));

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
vi.mock('~/features/dish/window-data', () => ({
    dishWindows: { read: () => Promise.resolve({}) },
}));

const REFUSED: RefusedDish = {
    lostGroupId: 'size',
    offIds: ['small'],
    pieces: 2,
    state: { answers: [], isLostSeen: true, lostGroupIds: [], problems: [] },
};

async function openAndRefuse(before: () => void): Promise<void> {
    await openWindow({
        address: 'kapsalon',
        kind: WindowKind.Dish,
        opener: null,
    });
    render(readWindow()?.content);
    before();
    shown.mock.lastCall?.[0].onRefused(REFUSED);
    await new Promise((resolve) => {
        setTimeout(resolve, 0);
    });
}

beforeEach(() => {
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
