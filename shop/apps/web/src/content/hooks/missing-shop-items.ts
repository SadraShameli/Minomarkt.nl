import {
    type Condition,
    type Field,
    type Payload,
    type PayloadRequest,
    type SanitizedConfig,
    type TabAsField,
    traverseFields,
} from 'payload';
import * as z from 'zod';

import { ShopItemKind } from '~/content/fields/shop-items';
import { blocks } from '~/content/lists/made';
import type { ShopItemNames } from '~/content/shop-item-names';

export interface PlaceWithMissingItems {
    readonly count: number;
    readonly link: string;
    readonly name: string;
}

interface Search {
    readonly config: SanitizedConfig;
    readonly data: object;
    readonly names: ShopItemNames;
    readonly user: PayloadRequest['user'];
}

const Kind = z.enum(ShopItemKind);

const Ids = z
    .union([z.string().transform((id) => [id]), z.array(z.string())])
    .catch([]);

const RichTextBlock = z.object({
    fields: z.looseObject({ blockType: z.string() }),
    type: z.literal('block'),
});

const Parent = z.object({ children: z.array(z.unknown()) });

function findTextBlocks(node: unknown): Record<string, unknown>[] {
    const block = RichTextBlock.safeParse(node);
    if (block.success) {
        return [block.data.fields];
    }
    const parent = Parent.safeParse(node);
    return parent.success ? parent.data.children.flatMap(findTextBlocks) : [];
}

function valueOf(ref: unknown, name: string): unknown {
    return typeof ref === 'object' && ref !== null && name in ref
        ? (ref as Record<string, unknown>)[name]
        : undefined;
}

function conditionOf(field: Field | TabAsField): Condition | undefined {
    return 'admin' in field ? field.admin?.condition : undefined;
}

export function findMissing(
    fields: Field[],
    ref: object,
    search: Search,
): string[] {
    const missing: string[] = [];
    let block = ref;
    traverseFields({
        callback: ({ field, next, parentPath, ref: siblings }) => {
            if (siblings === ref || valueOf(siblings, 'blockType')) {
                block = siblings as object;
            }
            const isShown = conditionOf(field)?.(
                search.data,
                siblings ?? {},
                {
                    blockData: block,
                    operation: 'update',
                    path: parentPath.split('.').filter(Boolean),
                    user: search.user,
                },
            );
            if (isShown === false) {
                next?.();
                return;
            }
            if (!('name' in field) || field.name === undefined) {
                return;
            }
            const value = valueOf(siblings, field.name);
            if (field.type === 'richText') {
                const root = valueOf(value, 'root');
                for (const inText of findTextBlocks(root)) {
                    const known = blocks.find(
                        ({ slug }) => slug === inText.blockType,
                    );
                    missing.push(
                        ...findMissing(known?.fields ?? [], inText, search),
                    );
                }
                return;
            }
            const kind = Kind.safeParse(field.custom?.shopItems);
            if (kind.success) {
                const known = search.names[kind.data];
                missing.push(
                    ...Ids.parse(value).filter((id) => !known.has(id)),
                );
            }
        },
        config: search.config,
        fields,
        fillEmpty: false,
        ref,
    });
    return missing;
}

export async function findPlacesWithMissingItems(
    payload: Payload,
    user: PayloadRequest['user'],
    names: ShopItemNames,
): Promise<PlaceWithMissingItems[]> {
    const { config } = payload;
    const { admin } = config.routes;
    const places: PlaceWithMissingItems[] = [];
    const look = (
        fields: Field[],
        data: object,
        link: string,
        name: string,
    ) => {
        const { length: count } = findMissing(fields, data, {
            config,
            data,
            names,
            user,
        });
        if (count > 0) {
            places.push({ count, link, name });
        }
    };
    for (const { admin: settings, fields, slug } of config.collections) {
        if (settings.hidden === true || slug.startsWith('payload-')) {
            continue;
        }
        const { docs } = await payload.find({
            collection: slug,
            depth: 0,
            draft: true,
            pagination: false,
        });
        for (const doc of docs) {
            const name = valueOf(doc, settings.useAsTitle ?? 'id');
            look(
                fields,
                doc,
                `${admin}/collections/${slug}/${doc.id}`,
                typeof name === 'string' && name !== '' ? name : `${doc.id}`,
            );
        }
    }
    for (const { fields, label, slug } of config.globals) {
        const data = await payload.findGlobal({ depth: 0, draft: true, slug });
        look(
            fields,
            data,
            `${admin}/globals/${slug}`,
            typeof label === 'string' ? label : slug,
        );
    }
    return places;
}
