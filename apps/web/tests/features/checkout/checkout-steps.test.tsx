import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';

import { CheckoutSteps } from '~/features/checkout/checkout-steps';
import { CheckoutPart, NO_PART } from '~/features/checkout/steps-done';

const { segments } = vi.hoisted(() => ({
    segments: vi.fn<() => string[]>(),
}));

vi.mock('next/navigation', () => ({ useSelectedLayoutSegments: segments }));
vi.mock('~/features/checkout/checkout-parts', () => ({
    useCheckoutParts: () => ({
        changed: NO_PART,
        filled: NO_PART,
        inView: CheckoutPart.Details,
    }),
}));
vi.mock('~/components/motion/gliding-marker', () => ({
    GlidingMarker: () => <i data-marker="" />,
}));

const stepWithMarker = (): Element | null | undefined =>
    document.querySelector('[data-marker]')?.closest('[aria-current="step"]');

beforeEach(() => {
    segments.mockReturnValue([]);
});

it('takes the marker to the step that is pressed', () => {
    render(<CheckoutSteps />);
    const [first, second] = screen.getAllByRole('link');
    expect(stepWithMarker()).toBe(first);
    fireEvent.click(second ?? document.body);
    expect(stepWithMarker()).toBe(second);
    expect(document.querySelectorAll('[data-marker]')).toHaveLength(1);
});

it('stands at paying, without links, on the page to pay', () => {
    segments.mockReturnValue(['betalen']);
    render(<CheckoutSteps />);
    expect(screen.queryByRole('link')).toBeNull();
    expect(stepWithMarker()?.textContent).toContain('Betaling');
});
