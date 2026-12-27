import { CategoryKind } from './values/catalogue.ts';
import { CoolingOff } from './values/order.ts';

export type CoolingOffLine = {
    packaged: boolean | null;
    categoryKinds: readonly (CategoryKind | null)[];
};

function isSealed({ packaged, categoryKinds }: CoolingOffLine): boolean {
    return packaged ?? categoryKinds.includes(CategoryKind.Drinks);
}

export function coolingOff(lines: readonly CoolingOffLine[]): CoolingOff {
    const sealed = lines.filter(isSealed);

    if (sealed.length === 0) {
        return CoolingOff.None;
    }
    return sealed.length === lines.length ? CoolingOff.All : CoolingOff.Part;
}
