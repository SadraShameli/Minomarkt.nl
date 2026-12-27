import { DishLabel } from '@minomarkt/shared/values/catalogue';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import {
    CategoryGroups,
    Facts,
    GroupedItems,
    ItemList,
    PriceText,
} from '~/features/menu-designs/kit/items';
import { indexMenu } from '~/features/menu-designs/menu/menu-index';

import { sampleItem, sizes } from '../menu/sample-item';
import { DUTCH_MENU } from '../words-in';

const SMALL_AND_LARGE = ['26 cm', '32 cm'];

function textsOf(slot: string): (string | null)[] {
    return [
        ...document.querySelectorAll(`[data-slot="${CSS.escape(slot)}"]`),
    ].map(({ textContent }) => textContent);
}

it('keeps what follows the first category when no category has dishes', () => {
    const business = {
        addressLine: '',
        deliveryService: '',
        deliveryUrl: '',
        email: '',
        locality: '',
        logo: null,
        name: '',
        openingGroups: [],
        phone: '',
        siteHost: '',
        storePhoto: null,
        streetAndCity: '',
    };
    render(
        <CategoryGroups
            afterFirst="Kader"
            categoryIds={[]}
            excluded={new Set()}
            menu={indexMenu(
                { business, categories: [], items: [] },
                DUTCH_MENU,
            )}
        />,
    );
    expect(textsOf('category-groups')).toEqual(['Kader']);
});

describe('dishes on a design', () => {
    it('have a price below each size', () => {
        render(
            <ItemList
                columns={SMALL_AND_LARGE}
                items={[
                    sampleItem('Margherita', {
                        options: sizes('26 cm', '32 cm'),
                    }),
                ]}
            />,
        );
        expect(textsOf('item')).toEqual(['Margherita€10,00€14,00']);
    });

    it('keep dishes without sizes apart, without an empty heading', () => {
        const sized = { options: sizes('26 cm', '32 cm') };
        render(
            <GroupedItems
                items={[
                    sampleItem('Margherita', sized),
                    sampleItem('Calzone'),
                    sampleItem('Tonno', sized),
                ]}
            />,
        );
        expect(textsOf('sizes')).toEqual(['26 cm32 cm']);
        expect(textsOf('item-group')).toEqual([
            '26 cm32 cmMargherita€10,00€14,00Tonno€10,00€14,00',
            'Calzone€10,00',
        ]);
    });

    it('say what they are and which side costs more', () => {
        render(
            <ItemList
                items={[
                    sampleItem('Schotel', {
                        labels: [DishLabel.Spicy],
                        options: {
                            'Patat of rijst': [
                                {
                                    label: 'Patat',
                                    price: '€10,00',
                                    surcharge: '',
                                },
                                {
                                    label: 'Rijst',
                                    price: '€11,00',
                                    surcharge: '€1',
                                },
                            ],
                        },
                    }),
                ]}
            />,
        );
        expect(screen.getByRole('img', { name: 'Pittig' })).toBeDefined();
        expect(textsOf('side-price')).toEqual(['met rijst + €1']);
    });

    it('show an old price and the deposit when there is one', () => {
        const { container } = render(
            <PriceText
                price={{
                    deposit: '+ €0,15 statiegeld',
                    now: '€2,00',
                    was: '€2,50',
                }}
            />,
        );
        expect(container.textContent.replaceAll(/\s+/g, ' ')).toContain(
            '€2,50 €2,00 + €0,15 statiegeld',
        );
        expect(container.querySelector('del')?.textContent).toContain('€2,50');
    });
});

describe('the facts of a category', () => {
    it('join free answers and name the ones that cost more', () => {
        render(
            <Facts
                facts={[
                    { label: 'Glazuur', values: [] },
                    {
                        label: 'Stijl',
                        values: [
                            { label: 'Chicago Style', surcharge: '€1' },
                            { label: 'New York Style', surcharge: '' },
                            { label: 'Italian Style', surcharge: '' },
                        ],
                    },
                ]}
            />,
        );
        expect(textsOf('facts')).toEqual([
            'StijlNew York of Italian Style · Chicago Style + €1',
        ]);
    });
});
