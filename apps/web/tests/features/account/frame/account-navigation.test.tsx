import { render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import {
    AccountNavigation,
    AccountTabs,
} from '~/features/account/frame/account-navigation';
import { AccountSection } from '~/features/account/frame/sections';

vi.mock('~/features/account/frame/actions', () => ({
    endSession: vi.fn(),
    signOut: vi.fn(),
}));

describe('the navigation of the account', () => {
    it('has five links and marks the page', () => {
        render(
            <AccountNavigation section={AccountSection.Order} showsPoints />,
        );
        const navigation = screen.getByRole('navigation', {
            name: 'Accountnavigatie',
        });
        expect(within(navigation).getAllByRole('link')).toHaveLength(5);
        expect(
            within(navigation)
                .getByRole('link', { name: 'Bestellingen' })
                .getAttribute('aria-current'),
        ).toBe('true');
    });

    it('leaves the points out when the programme is off', () => {
        render(
            <AccountNavigation
                section={AccountSection.Overview}
                showsPoints={false}
            />,
        );
        expect(screen.queryByRole('link', { name: /Punten/ })).toBeNull();
    });

    it('marks the tab of the page', () => {
        render(<AccountTabs beat={0} section={AccountSection.Addresses} />);
        expect(
            screen
                .getByRole('link', { name: 'Adressen' })
                .getAttribute('aria-current'),
        ).toBe('page');
        expect(
            screen
                .getByRole('link', { name: 'Voorkeuren' })
                .getAttribute('aria-current'),
        ).toBeNull();
    });
});
