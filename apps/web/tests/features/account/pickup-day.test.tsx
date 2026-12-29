import { act, render } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { PickupDay } from '~/features/account/pickup-day';

const BEFORE_MIDNIGHT = '2027-01-08T22:59:30.000Z';
const TEXTS = {
    other: 'Een andere dag',
    today: 'Vandaag',
};
const FRIDAY = { ...TEXTS, day: '2027-01-08', isToday: true };
const SATURDAY = { ...TEXTS, day: '2027-01-09', isToday: false };

beforeEach(() => {
    vi.useFakeTimers({ now: new Date(BEFORE_MIDNIGHT) });
});

afterEach(() => {
    vi.useRealTimers();
});

describe('the day of a pickup on a page that stays open', () => {
    it.each([
        ['is no longer today', FRIDAY, 'Vandaag', 'Een andere dag'],
        ['becomes today', SATURDAY, 'Een andere dag', 'Vandaag'],
    ])('%s after midnight in Alkmaar', (_, texts, before, after) => {
        const { container } = render(<PickupDay {...texts} />);
        expect(container.textContent).toBe(before);
        act(() => {
            vi.advanceTimersByTime(60_000);
        });
        expect(container.textContent).toBe(after);
    });

    it('is right at once when the page is seen again', () => {
        const { container } = render(<PickupDay {...FRIDAY} />);
        vi.setSystemTime('2027-01-09T07:00:00.000Z');
        act(() => {
            document.dispatchEvent(new Event('visibilitychange'));
        });
        expect(container.textContent).toBe('Een andere dag');
    });

    it('starts with the day of the server', () => {
        vi.setSystemTime('2027-01-09T07:00:00.000Z');
        expect(renderToString(<PickupDay {...FRIDAY} />)).toBe('Vandaag');
    });
});
