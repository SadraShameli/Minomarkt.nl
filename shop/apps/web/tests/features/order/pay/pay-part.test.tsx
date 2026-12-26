import { PayMethod, WayToPay } from '@minomarkt/shared/values/order';
import { act, fireEvent, render, screen } from '@testing-library/react';
import type { ComponentProps } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { PayPart } from '~/features/order/pay/pay-part';
import { wayOf } from '~/features/order/pay/ways-to-pay';

const { fail } = vi.hoisted(() => ({
    fail: { current: null as (() => void) | null },
}));

vi.mock('~/features/order/pay/card-fields', () => ({
    CARD_NOT_POSSIBLE: 'Kaart lukt niet',
    CardFields: ({ onUnavailable }: { onUnavailable: () => void }) => {
        fail.current = onUnavailable;
        return null;
    },
}));
vi.mock('~/lib/hold-place', () => ({ holdPlace: vi.fn() }));

const SELLER = {
    address: {
        city: 'Voorbeeldstad',
        latitude: null,
        locality: '',
        longitude: null,
        postcode: '1000 AA',
        street: 'Voorbeeldstraat 1',
    },
    email: 'winkel@example.test',
    kvk: '00000000',
    legalName: 'Voorbeeld B.V.',
    phone: '020 000 1042',
    vat: '',
};

const onChoose = vi.fn();

function show(changes: Partial<ComponentProps<typeof PayPart>> = {}) {
    return render(
        <PayPart
            card={{ profileId: 'pfl_example', testMode: true }}
            cardRef={null}
            chosen={wayOf(PayMethod.Ideal)}
            coolingOff={{ answer: 'part', dishes: ['Cola'] }}
            isSending={false}
            onChoose={onChoose}
            pickup={{ day: '2027-01-09', end: '18:15', start: '18:00' }}
            place="checkout"
            seller={SELLER}
            totalCents={2500}
            ways={{
                payMethods: [PayMethod.Ideal, PayMethod.CreditCard],
                waysToPay: [WayToPay.Online, WayToPay.Cash],
            }}
            {...changes}
        />,
    );
}

beforeEach(() => {
    vi.clearAllMocks();
    fail.current = null;
});

describe('choosing a way to pay', () => {
    it('offers the ways that are on and tells the choice', () => {
        show();
        expect(screen.getAllByRole('radio')).toHaveLength(3);
        fireEvent.click(screen.getByText('Contant bij afhalen'));
        expect(onChoose).toHaveBeenCalledWith({
            method: null,
            way: WayToPay.Cash,
        });
    });

    it('asks no way when nothing is due', () => {
        show({ totalCents: 0 });
        expect(screen.queryByRole('radio')).toBeNull();
        expect(
            screen.getByRole('button', { name: 'Bestelling plaatsen' }),
        ).toBeDefined();
        expect(screen.queryByText(/Je betaalt/)).toBeNull();
    });

    it('says that no way is left, and does not send', () => {
        show({ ways: { payMethods: [], waysToPay: [] } });
        expect(
            screen.getByText(/geen beschikbare betaalmethoden/),
        ).toBeDefined();
        expect(
            screen
                .getByRole('button', { name: 'Bestellen en betalen' })
                .hasAttribute('disabled'),
        ).toBe(true);
    });

    it('keeps the other ways when card is not possible', () => {
        show();
        act(() => fail.current?.());
        expect(screen.getByText('Kaart lukt niet')).toBeDefined();
        const off = screen
            .getAllByRole('radio')
            .map((radio) => radio.getAttribute('aria-disabled'));
        expect(off.filter((value) => value === 'true')).toHaveLength(1);
    });
});

describe('what stands with the last button', () => {
    it('is the total, the time, the way and the cooling-off period', () => {
        show();
        expect(screen.getByText('€ 25,00')).toBeDefined();
        expect(
            screen.getByText('Afhalen op zaterdag 9 januari, 18:00 - 18:15.'),
        ).toBeDefined();
        expect(screen.getByText('Je betaalt met iDEAL of Wero.')).toBeDefined();
        expect(screen.getByText(/Voor Cola heb je/)).toBeDefined();
        expect(
            screen.getByRole('link', { name: 'Bel' }).getAttribute('href'),
        ).toBe('tel:0200001042');
        expect(
            screen.getByRole('link', { name: 'mail' }).getAttribute('href'),
        ).toBe('mailto:winkel@example.test');
    });

    it('leaves out a detail of the seller that is missing', () => {
        const { container } = show();
        const labels = [...container.querySelectorAll('dt')].map(
            ({ textContent }) => textContent,
        );
        expect(labels).toEqual([
            'Naam:',
            'Adres:',
            'Telefoon:',
            'E-mailadres:',
            'KvK-nummer:',
        ]);
    });

    it('does not send twice', () => {
        show({ isSending: true });
        const button = screen.getByRole('button', { name: /Even geduld/ });
        expect(button.getAttribute('aria-disabled')).toBe('true');
        expect(fireEvent.click(button)).toBe(false);
    });
});
