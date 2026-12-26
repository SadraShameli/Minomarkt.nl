import { Weekday } from '@minomarkt/shared/values/order';
import { render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { OpeningStatus } from '~/components/page/opening-status';

const NOW = '2027-01-09T10:00:00.000Z';
const DAYS = Object.values(Weekday).map((weekday) => ({
    closed: false,
    closes: '21:00',
    opens: '12:00',
    weekday,
}));

beforeEach(() => {
    vi.useFakeTimers({ now: new Date(NOW) });
});

afterEach(() => {
    vi.useRealTimers();
});

function textOf(element: HTMLElement): string {
    return (element.textContent ?? '').replaceAll('\u00A0', ' ');
}

describe('the opening status', () => {
    it('names what is open, with a dot', () => {
        const { container } = render(<OpeningStatus days={DAYS} now={NOW} />);
        expect(textOf(container)).toBe(
            'Eten afhalen:Vandaag open van 12:00 tot 21:00',
        );
        expect(container.querySelector('svg')).toBeNull();
    });

    it('is a clock with only the hours on the order page', () => {
        const { container } = render(
            <OpeningStatus days={DAYS} hasClock now={NOW} />,
        );
        expect(textOf(container)).toBe('Vandaag open van 12:00 tot 21:00');
        expect(container.querySelector('svg')).not.toBeNull();
        expect(screen.queryByText('Eten afhalen:')).toBeNull();
    });
});
