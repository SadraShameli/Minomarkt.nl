import type { CompanyForSite } from '@minomarkt/shared/shapes/site-settings';

import { DrawingName } from '~/components/drawings/names';

const SHOP_NAME = 'Minomarkt';
const SENTENCE_END = /(?<=[.!?])\s+/u;

export interface RequestStep {
    readonly drawing: DrawingName;
    readonly text: string;
}

export interface RequestSteps {
    readonly steps: readonly RequestStep[];
    readonly text: string;
}

export function requestSteps(
    text: string,
    address: Pick<CompanyForSite['address'], 'city' | 'street'> | null,
): RequestSteps {
    const [first, second, third, ...others] = text.trim().split(SENTENCE_END);
    if (!first || !second || !third || others.length > 0 || !address?.street) {
        return { steps: [], text };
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
        text: third,
    };
}
