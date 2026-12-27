import type { CoolingOffAnswer } from '@minomarkt/shared/shapes/cart';
import { CoolingOff } from '@minomarkt/shared/values/order';

export interface CoolingOffText {
    readonly hasPeriod: boolean;
    readonly text: string;
}

const FRESH = 'Voor vers eten geldt geen wettelijke bedenktijd.';

const names = new Intl.ListFormat('nl', { type: 'conjunction' });

export function coolingOffText({
    answer,
    dishes,
}: CoolingOffAnswer): CoolingOffText {
    switch (answer) {
        case CoolingOff.None: {
            return { hasPeriod: false, text: FRESH };
        }
        case CoolingOff.Part: {
            return {
                hasPeriod: true,
                text: `${FRESH} Voor ${names.format(new Set(dishes))} heb je na het afhalen 14 dagen bedenktijd.`,
            };
        }
        case CoolingOff.All: {
            return {
                hasPeriod: true,
                text: 'Je hebt na het afhalen 14 dagen bedenktijd.',
            };
        }
    }
}
