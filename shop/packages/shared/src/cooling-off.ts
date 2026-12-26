import type { CoolingOffAnswer } from './shapes/cart.ts';
import { CategoryKind } from './values/catalogue.ts';
import { CoolingOff } from './values/order.ts';

export type CoolingOffLine = {
    name: string;
    packaged: boolean | null;
    categoryKinds: readonly (CategoryKind | null)[];
};

function isSealed({ packaged, categoryKinds }: CoolingOffLine): boolean {
    return packaged ?? categoryKinds.includes(CategoryKind.Drinks);
}

export function coolingOff(lines: readonly CoolingOffLine[]): CoolingOffAnswer {
    const sealed = lines.filter(isSealed);

    if (sealed.length === 0) {
        return { answer: CoolingOff.None, dishes: [] };
    }
    if (sealed.length === lines.length) {
        return { answer: CoolingOff.All, dishes: [] };
    }

    return {
        answer: CoolingOff.Part,
        dishes: [...new Set(sealed.map(({ name }) => name))],
    };
}
