import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { keepDraft, takeDraft } from '~/features/account/form-draft';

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
