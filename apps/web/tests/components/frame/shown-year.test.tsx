import { render, screen } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { afterEach, expect, it, vi } from 'vitest';

import { ShownYear } from '~/components/frame/shown-year';

afterEach(() => {
    vi.useRealTimers();
});

it('says the year of the page first, and then the one of now in the shop', () => {
    vi.useFakeTimers({ now: Date.parse('2027-12-31T23:00:00Z') });
    expect(renderToString(<ShownYear year="2027" />)).toBe('2027');
    render(<ShownYear year="2027" />);
    expect(screen.getByText('2028')).toBeTruthy();
});
