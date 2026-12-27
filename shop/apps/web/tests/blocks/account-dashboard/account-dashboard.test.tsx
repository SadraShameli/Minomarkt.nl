import { render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

import { AccountDashboard } from '~/blocks/account-dashboard/account-dashboard';
import { BlockPlace } from '~/views/types';

const { Dashboard } = vi.hoisted(() => ({
    Dashboard: vi.fn(
        ({ heading, intro }: { heading: string; intro: string }) =>
            `${heading}|${intro}`,
    ),
}));

vi.mock('~/features/account/account-dashboard', () => ({
    AccountDashboard: Dashboard,
}));

function show(fields: object): void {
    render(
        <AccountDashboard
            block={{ blockType: 'account-dashboard', id: 'one', ...fields }}
            page={{
                address: '/account/',
                blocks: [],
                id: 'page',
                text: null,
                title: 'Account',
            }}
            Blocks={() => null}
            place={BlockPlace.Whole}
            searchParams={Promise.resolve({})}
        />,
    );
}

afterEach(() => {
    vi.clearAllMocks();
});

it.each([
    [{ heading: ' Welkom ', intro: 'Log in.' }, 'Welkom|Log in.'],
    [{ heading: null }, '|'],
])('gives %o to the account', (fields, text) => {
    show(fields);
    expect(screen.getByText(text)).toBeDefined();
});
