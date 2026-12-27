import * as z from 'zod';

const FAULT_NAME = 'GoogleMenuFault';

export const MenuFault = {
    ChoicesTooLong: 'choices_too_long',
    LocationWrong: 'location_wrong',
    NoFixedPrice: 'no_fixed_price',
    OtherAddress: 'other_address',
    PageWrong: 'page_wrong',
    SeveralMenus: 'several_menus',
    SiteSilent: 'site_silent',
} as const;

export type MenuFault = (typeof MenuFault)[keyof typeof MenuFault];

const FaultyDish = z.object({ id: z.string(), name: z.string() });

export type FaultyDish = z.infer<typeof FaultyDish>;

const ThrownMenuFault = z.object({
    dish: FaultyDish.nullable(),
    fault: z.enum(MenuFault),
    name: z.literal(FAULT_NAME),
});

export type ThrownMenuFault = z.infer<typeof ThrownMenuFault>;

class GoogleMenuFault extends Error {
    override readonly name = FAULT_NAME;

    constructor(
        readonly fault: MenuFault,
        readonly dish: FaultyDish | null,
    ) {
        super(`The Google menu stops: ${fault}`);
    }
}

export function throwMenuFault(
    fault: MenuFault,
    dish: FaultyDish | null = null,
): never {
    throw new GoogleMenuFault(
        fault,
        dish && { id: dish.id, name: dish.name },
    );
}

export function readMenuFault(error: unknown): ThrownMenuFault | null {
    const thrown = ThrownMenuFault.safeParse(error);
    return thrown.success ? thrown.data : null;
}
