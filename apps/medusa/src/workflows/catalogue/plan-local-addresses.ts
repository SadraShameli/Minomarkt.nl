import type { AddressKind } from '@minomarkt/shared/values/catalogue';
import type { Locale } from '@minomarkt/shared/values/locale';

export interface PlacedThing {
    readonly address: string;
    readonly id: string;
}

export interface LocalAddressRow {
    readonly address: string;
    readonly id: string;
    readonly kind: AddressKind;
    readonly locale: Locale;
    readonly thing_id: string;
}

export interface WantedAddress {
    readonly address: string | null;
    readonly locale: Locale;
}

export interface LocalAddressPlan {
    readonly made: readonly Omit<LocalAddressRow, 'id'>[];
    readonly refused: readonly Locale[];
    readonly removed: readonly LocalAddressRow[];
    readonly updated: readonly LocalAddressRow[];
}

export function planLocalAddresses(
    { address: dutch, id: thingId }: PlacedThing,
    kind: AddressKind,
    wanted: readonly WantedAddress[],
    {
        rows,
        things,
    }: {
        readonly rows: readonly LocalAddressRow[];
        readonly things: readonly PlacedThing[];
    },
): LocalAddressPlan {
    const others = things.filter(({ id }) => id !== thingId);
    const otherIds = new Set(others.map(({ id }) => id));
    const taken = new Set([
        ...others.map(({ address }) => address),
        ...rows
            .filter(({ thing_id }) => otherIds.has(thing_id))
            .map(({ address }) => address),
    ]);
    const made: Omit<LocalAddressRow, 'id'>[] = [];
    const updated: LocalAddressRow[] = [];
    const refused: Locale[] = [];
    const removed: LocalAddressRow[] = [];
    for (const { address: typed, locale } of wanted) {
        const address = typed === dutch ? null : typed;
        const before = rows.find(
            (row) => row.locale === locale && row.thing_id === thingId,
        );
        if (address === (before?.address ?? null)) {
            continue;
        }
        if (address !== null && taken.has(address)) {
            refused.push(locale);
            continue;
        }
        const inTheWay =
            address === null
                ? before
                : rows.find(
                      (row) => row.locale === locale && row.address === address,
                  );
        if (inTheWay !== undefined) {
            removed.push(inTheWay);
        }
        if (address === null) {
            continue;
        }
        if (before === undefined) {
            made.push({ address, kind, locale, thing_id: thingId });
        } else {
            updated.push({ ...before, address });
        }
    }
    return { made, refused, removed, updated };
}
