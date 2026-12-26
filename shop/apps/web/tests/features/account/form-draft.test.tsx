import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as z from 'zod';

import { keepDraft, takeDraft } from '~/features/account/form-draft';

const Shape = z.object({ city: z.string() });
const TYPED = { city: 'Voorbeeldstad' };

beforeEach(() => {
    vi.useFakeTimers();
});

afterEach(() => {
    vi.useRealTimers();
    window.sessionStorage.clear();
});

describe('draft of a form', () => {
    it('gives back once what the same customer typed', () => {
        keepDraft('address:new', 'cus_1', TYPED);
        expect(takeDraft('address:new', 'cus_1', Shape)).toEqual(TYPED);
        expect(takeDraft('address:new', 'cus_1', Shape)).toBeNull();
    });

    it('waits for its own form', () => {
        keepDraft('address:new', 'cus_1', TYPED);
        expect(takeDraft('address:1', 'cus_1', Shape)).toBeNull();
        expect(takeDraft('address:new', 'cus_1', Shape)).toEqual(TYPED);
    });

    it('shows another customer nothing and removes it', () => {
        keepDraft('address:new', 'cus_1', TYPED);
        expect(takeDraft('address:new', 'cus_2', Shape)).toBeNull();
        expect(window.sessionStorage).toHaveLength(0);
    });

    it('is over after an hour', () => {
        keepDraft('address:new', 'cus_1', TYPED);
        vi.advanceTimersByTime(60 * 60 * 1000);
        expect(takeDraft('address:new', 'cus_1', Shape)).toBeNull();
    });

    it('ignores a text that cannot be read', () => {
        window.sessionStorage.setItem('mino-form-draft', '{');
        expect(takeDraft('address:new', 'cus_1', Shape)).toBeNull();
    });
});
