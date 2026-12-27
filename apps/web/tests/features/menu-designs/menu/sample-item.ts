import type { MenuItem } from '~/features/menu-designs/menu/menu-item';

export function sampleItem(
    id: string,
    changes: Partial<MenuItem> = {},
): MenuItem {
    return {
        allergens: '',
        allergensChecked: true,
        description: '',
        id,
        image: null,
        labels: [],
        options: {},
        price: { deposit: '', now: '€10,00', was: '' },
        title: id,
        ...changes,
    };
}

export function sizes(...labels: readonly string[]): MenuItem['options'] {
    return {
        Formaat: labels.map((label, place) => ({
            label,
            price: `€${10 + place * 4},00`,
            surcharge: place === 0 ? '' : `€${place * 4}`,
        })),
    };
}
