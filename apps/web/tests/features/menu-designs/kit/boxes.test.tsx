import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import {
    GlazePanel,
    ItemBox,
    SideTitleBox,
} from '~/features/menu-designs/kit/boxes';
import { DrinksBox } from '~/features/menu-designs/kit/drinks';
import { OpeningHours } from '~/features/menu-designs/kit/opening-hours';
import { DishPhoto } from '~/features/menu-designs/kit/photos';
import { PriceBadge } from '~/features/menu-designs/kit/price-badge';

import { sampleItem, sizes } from '../menu/sample-item';

vi.mock('next/image', () => ({
    default: ({ alt, src }: { alt: string; src: string }) => (
        <span aria-label={alt} data-src={src} role="img" />
    ),
}));

const PHOTO = {
    address: '/api/media/file/pizza.jpg',
    alternativeText: '',
    id: '1',
};

function price(now: string) {
    return { deposit: '', now, was: '' };
}

describe('boxes', () => {
    it.each([GlazePanel, ItemBox, SideTitleBox])(
        'show nothing when empty',
        (Shown) => {
            const { container } = render(<Shown items={[]} title="Dönerbox" />);
            expect(container.childElementCount).toBe(0);
        },
    );

    it('has the sizes beside the title', () => {
        render(
            <ItemBox
                items={[sampleItem('Patat', { options: sizes('S', 'L') })]}
                title="Patat en meer"
            />,
        );
        const texts = ['Patat en meer', 'S', 'L', '€10,00', '€14,00'];
        for (const text of texts) {
            expect(screen.getByText(text)).toBeDefined();
        }
    });

    it('names the glazes under the dishes with a glaze', () => {
        const Glazuur = [
            { label: 'Honing', price: '€10,00', surcharge: '' },
            { label: 'Pittig', price: '€10,00', surcharge: '' },
        ];
        render(
            <GlazePanel
                items={[sampleItem('Wings', { options: { Glazuur } })]}
                title="Grill"
            />,
        );
        const texts = ['Grill', 'Wings', 'Kies je glazuur', 'Honing', 'Pittig'];
        for (const text of texts) {
            expect(screen.getByText(text)).toBeDefined();
        }
    });
});

describe('drinks', () => {
    it('has one line per price and at most four photos', () => {
        const { container } = render(
            <DrinksBox
                items={['Cola', 'Water', 'Thee', 'Sap', 'Ayran'].map(
                    (name, place) =>
                        sampleItem(name, {
                            image: PHOTO,
                            price: price(place === 1 ? '€2,00' : '€2,50'),
                        }),
                )}
                title="Dranken"
            />,
        );
        expect(screen.getAllByText('€2,50')).toHaveLength(1);
        expect(screen.getAllByText('€2,00')).toHaveLength(1);
        expect(container.querySelectorAll('[data-src]')).toHaveLength(4);
    });
});

describe('a photo of a dish', () => {
    it('shows nothing without a dish or a photo', () => {
        const { container } = render(
            <>
                <DishPhoto className="size-10" item={null} />
                <DishPhoto className="size-10" item={sampleItem('Pizza')} />
            </>,
        );
        expect(container.childElementCount).toBe(0);
    });

    it('has the name of the dish under it when asked', () => {
        render(
            <DishPhoto
                className="size-10"
                hasName
                item={sampleItem('Pizza', { image: PHOTO })}
            />,
        );
        expect(screen.getByRole('img', { name: 'Pizza' })).toBeDefined();
        expect(screen.getByText('Pizza').tagName).toBe('FIGCAPTION');
    });
});

describe('the price on a photo', () => {
    it('says from which price with more sizes', () => {
        render(
            <PriceBadge
                item={sampleItem('pizza', { options: sizes('S', 'L') })}
            />,
        );
        expect(screen.getByText('Vanaf')).toBeDefined();
        expect(screen.getByText('€10,00')).toBeDefined();
    });

    it('has only the price without a name or sizes', () => {
        const { container } = render(<PriceBadge item={sampleItem('pizza')} />);
        expect(container.textContent).toBe('€10,00');
    });
});

describe('opening hours', () => {
    it('has each group with its days', () => {
        render(
            <OpeningHours
                groups={[
                    {
                        isPickup: true,
                        name: 'Afhalen',
                        rows: [{ days: 'dagelijks', hours: '12:00–21:00' }],
                    },
                ]}
            />,
        );
        expect(screen.getByText('dagelijks')).toBeDefined();
        expect(screen.getByText('12:00–21:00')).toBeDefined();
    });
});
