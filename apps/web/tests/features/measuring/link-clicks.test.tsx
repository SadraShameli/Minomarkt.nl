import { DeliveryPlace } from '@minomarkt/shared/values/measuring';
import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { LinkClicks } from '~/features/measuring/link-clicks';

const { measureDeliveryClick } = vi.hoisted(() => ({
    measureDeliveryClick: vi.fn(),
}));

vi.mock('~/features/measuring/events', () => ({ measureDeliveryClick }));

const DELIVERY = 'https://delivery.example.test/shop';

function click(deliveryUrl: string, address: string, place?: string): void {
    render(
        <>
            <LinkClicks deliveryUrl={deliveryUrl} />
            <div data-delivery-place={place}>
                <a href={address}>
                    <span>Bestellen</span>
                </a>
            </div>
        </>,
    );
    fireEvent.click(screen.getByText('Bestellen'));
}

afterEach(() => {
    measureDeliveryClick.mockClear();
});

describe('links to delivery', () => {
    it.each([
        ['order_bar', DeliveryPlace.OrderBar],
        ['invented', DeliveryPlace.Other],
        [undefined, DeliveryPlace.Other],
    ])('sends the place %s', (place, sent) => {
        click(DELIVERY, `${DELIVERY}/menu`, place);
        expect(measureDeliveryClick.mock.calls).toEqual([[sent]]);
    });

    it('counts a press that React stops on a part that does not work yet', () => {
        const ended = new AbortController();
        document.addEventListener('click', (event) => event.stopPropagation(), {
            capture: true,
            signal: ended.signal,
        });
        click(DELIVERY, `${DELIVERY}/menu`, 'order_bar');
        ended.abort();
        expect(measureDeliveryClick).toHaveBeenCalledOnce();
    });

    it('leaves other links alone', () => {
        click(DELIVERY, 'https://other.example.test/', 'home');
        expect(measureDeliveryClick).not.toHaveBeenCalled();
    });

    it('listens to nothing without a link in the settings', () => {
        click('', `${DELIVERY}/menu`, 'home');
        expect(measureDeliveryClick).not.toHaveBeenCalled();
    });
});
