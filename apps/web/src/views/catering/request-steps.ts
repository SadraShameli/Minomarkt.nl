import type { CompanyForSite } from '@minomarkt/shared/shapes/site-settings';

import { DrawingName } from '~/components/drawings/names';

const SHOP_NAME = 'Minomarkt';

export interface RequestStep {
    readonly drawing: DrawingName;
    readonly text: string;
}

export interface RequestSteps {
    readonly steps: readonly RequestStep[];
    readonly text: string;
}

export function requestSteps(
    { first, second, text }: Record<'first' | 'second' | 'text', string>,
    address: Pick<CompanyForSite['address'], 'city' | 'street'> | null,
): RequestSteps {
    if (first === '' || second === '' || !address?.street) {
        return {
            steps: [],
            text: [first, second, text].filter(Boolean).join(' '),
        };
    }
    return {
        steps: [
            { drawing: DrawingName.Phone, text: first },
            { drawing: DrawingName.Chat, text: second },
            {
                drawing: DrawingName.Bag,
                text: `Je haalt je bestelling op bij ${SHOP_NAME}, ${address.street} in ${address.city}.`,
            },
        ],
        text,
    };
}
