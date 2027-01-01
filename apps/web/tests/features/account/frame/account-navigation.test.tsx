import { withMessages } from '@minomarkt/web/tests/with-messages';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import {
    AccountNavigation,
    AccountTabs,
} from '~/features/account/frame/account-navigation';
import { AccountSection } from '~/features/account/frame/sections';

vi.mock('~/features/account/server/actions', () => ({ endSession: vi.fn() }));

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

    it('moves the focus with the arrow keys, and stops at the ends', () => {
        render(
            <AccountNavigation section={AccountSection.Overview} showsPoints />,
        );
        const [first, second] = within(
            screen.getByRole('navigation', { name: 'Accountnavigatie' }),
        ).getAllByRole('link');
        first?.focus();
        fireEvent.keyDown(first ?? document, { key: 'ArrowRight' });
        expect(document.activeElement).toBe(second);
        fireEvent.keyDown(second ?? document, { key: 'ArrowLeft' });
        expect(document.activeElement).toBe(first);
        fireEvent.keyDown(first ?? document, { key: 'ArrowLeft' });
        expect(document.activeElement).toBe(first);
    });

    it('leaves an arrow with a held key to the browser', () => {
        render(
            <AccountNavigation section={AccountSection.Overview} showsPoints />,
        );
        const [first] = within(
            screen.getByRole('navigation', { name: 'Accountnavigatie' }),
        ).getAllByRole('link');
        first?.focus();
        expect(
            fireEvent.keyDown(first ?? document, {
                altKey: true,
                key: 'ArrowRight',
            }),
        ).toBe(true);
        expect(document.activeElement).toBe(first);
    });

    it('turns the arrow keys around from right to left', () => {
        render(
            withMessages(
                'ar',
                <AccountNavigation
                    section={AccountSection.Overview}
                    showsPoints
                />,
            ),
        );
        const [first, second] = screen.getAllByRole('link');
        first?.focus();
        fireEvent.keyDown(first ?? document, { key: 'ArrowLeft' });
        expect(document.activeElement).toBe(second);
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
        render(<AccountTabs section={AccountSection.Addresses} />);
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
