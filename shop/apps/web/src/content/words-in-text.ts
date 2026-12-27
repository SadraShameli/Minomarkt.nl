import type { Block } from 'payload';

export const CART_PERIOD = 'cart-period';
export const ONLY_WITH_ADDRESS_SEARCH = 'only-with-address-search';
export const ONLY_WITH_SMS = 'only-with-sms';

export const wordsInText: Block[] = [
    {
        fields: [],
        labels: {
            plural: 'Bewaartijd winkelmandje',
            singular: 'Bewaartijd winkelmandje',
        },
        slug: CART_PERIOD,
    },
    {
        fields: [],
        labels: {
            plural: 'Regel alleen als adressen zoeken aan staat',
            singular: 'Regel alleen als adressen zoeken aan staat',
        },
        slug: ONLY_WITH_ADDRESS_SEARCH,
    },
    {
        fields: [],
        labels: {
            plural: 'Regel alleen als sms aan staat',
            singular: 'Regel alleen als sms aan staat',
        },
        slug: ONLY_WITH_SMS,
    },
];
