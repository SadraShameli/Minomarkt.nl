import { render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import {
    keepDraft,
    keepTyped,
    takeDraft,
    useDraftKeeper,
} from '~/features/account/form-draft';

const OWNER = { address: '/account/adres/', customerId: 'cus_1' };

beforeEach(() => {
    vi.useFakeTimers();
    window.sessionStorage.clear();
});

afterEach(() => {
    vi.useRealTimers();
});

it('gives back what was typed, once', () => {
    keepDraft(OWNER, { city: 'Voorbeeldstad', isDefault: true });
    expect(takeDraft(OWNER)).toEqual({
        city: 'Voorbeeldstad',
        isDefault: true,
    });
    expect(takeDraft(OWNER)).toBeNull();
});

it('never keeps a password', () => {
    keepDraft(OWNER, { currentPassword: 'geheim', firstName: 'Sam' });
    expect(window.sessionStorage.getItem('mino-account-draft')).not.toContain(
        'geheim',
    );
    expect(takeDraft(OWNER)).toEqual({ firstName: 'Sam' });
});

it('forgets it after an hour', () => {
    keepDraft(OWNER, { city: 'Voorbeeldstad' });
    vi.advanceTimersByTime(60 * 60 * 1000 + 1);
    expect(takeDraft(OWNER)).toBeNull();
});

it('gives nothing to another customer', () => {
    keepDraft(OWNER, { city: 'Voorbeeldstad' });
    expect(takeDraft({ ...OWNER, customerId: 'cus_2' })).toBeNull();
});

it('waits for the page it belongs to', () => {
    keepDraft(OWNER, { city: 'Voorbeeldstad' });
    expect(takeDraft({ ...OWNER, address: '/account/bewerken/' })).toBeNull();
    expect(takeDraft(OWNER)).toEqual({ city: 'Voorbeeldstad' });
});

function KeptForm({ keep }: { readonly keep: () => void }) {
    return (
        <form ref={useDraftKeeper(keep)}>
            <input aria-label="Plaats" />
        </form>
    );
}

it('is kept by the form of a changed field, while that form is there', () => {
    const keep = vi.fn();
    const { unmount } = render(<KeptForm keep={keep} />);
    const field = screen.getByLabelText('Plaats');
    expect(keepTyped([field])).toBe(true);
    expect(keep).toHaveBeenCalledOnce();
    unmount();
    expect(keepTyped([field])).toBe(false);
    expect(keep).toHaveBeenCalledOnce();
});

it('keeps one form, and still tells that another one is lost', () => {
    const keep = vi.fn();
    render(
        <>
            <KeptForm keep={keep} />
            <form>
                <input aria-label="Wachtwoord" type="password" />
            </form>
        </>,
    );
    expect(
        keepTyped([
            screen.getByLabelText('Wachtwoord'),
            screen.getByLabelText('Plaats'),
        ]),
    ).toBe(false);
    expect(keep).toHaveBeenCalledOnce();
});
