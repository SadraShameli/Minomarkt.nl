import type { Field, Payload, PayloadRequest, SanitizedConfig } from 'payload';
import * as z from 'zod';

import { ShopItemKind } from '~/content/fields/shop-items';
import { readAllContent, walkFields } from '~/content/utilities/all-content';
import type { ShopItemNames } from '~/content/utilities/shop-item-names';

export interface PlaceWithMissingItems {
    readonly count: number;
    readonly link: string;
    readonly name: string;
}

interface Search {
    readonly config: SanitizedConfig;
    readonly names: ShopItemNames;
    readonly user: PayloadRequest['user'];
}

const Kind = z.enum(ShopItemKind);

const Ids = z
    .union([z.string().transform((id) => [id]), z.array(z.string())])
    .catch([]);

export function findMissing(
    fields: Field[],
    data: object,
    { config, names, user }: Search,
): string[] {
    const missing: string[] = [];
    walkFields(
        fields,
        data,
        { config, onlyShownTo: { data, user } },
        (field, value) => {
            const kind = Kind.safeParse(field.custom?.shopItems);
            if (kind.success) {
                const known = names[kind.data];
                missing.push(
                    ...Ids.parse(value).filter((id) => !known.has(id)),
                );
            }
        },
    );
    return missing;
}

export async function findPlacesWithMissingItems(
    payload: Payload,
    user: PayloadRequest['user'],
    names: ShopItemNames,
): Promise<PlaceWithMissingItems[]> {
    const { config } = payload;
    return (await readAllContent(payload, true)).flatMap(
        ({ data, fields, link, name }) => {
            const { length: count } = findMissing(fields, data, {
                config,
                names,
                user,
            });
            return count === 0 ? [] : [{ count, link, name }];
        },
    );
}
