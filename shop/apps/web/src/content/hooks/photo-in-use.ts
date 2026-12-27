import type { PhotoUse } from '@minomarkt/shared/shapes/photos';
import type { PhotoPlace } from '@minomarkt/shared/values/photos';
import {
    APIError,
    type CollectionBeforeDeleteHook,
    type Field,
    type Payload,
    type PayloadRequest,
    type SanitizedConfig,
    traverseFields,
} from 'payload';
import { extractID } from 'payload/shared';

import { readPhotoUses } from '~/content/ask-shop-about-photo';
import { blocks } from '~/content/lists/made';

type PhotoId = number | string;

const MEDIA = 'media';
const MOST_NAMED = 5;

const NO_ANSWER =
    'We kunnen nu niet nakijken of een gerecht deze foto gebruikt. Probeer het zo nog eens.';

const PLACE_NAMES: Readonly<Record<PhotoPlace, (name: string) => string>> = {
    category: (name) => `de categorie ${name}`,
    company: () => 'het logo van de winkel',
    product: (name) => name,
    restaurant: () => 'de foto van de winkel',
};

function valueOf(ref: unknown, name: string): unknown {
    return typeof ref === 'object' && ref !== null && name in ref
        ? (ref as Record<string, unknown>)[name]
        : undefined;
}

function isThis(value: unknown, id: PhotoId): boolean {
    const one = valueOf(value, 'id') ?? value;
    return (
        (typeof one === 'number' || typeof one === 'string') &&
        String(extractID(one)) === String(id)
    );
}

function isInText(
    node: unknown,
    id: PhotoId,
    config: SanitizedConfig,
): boolean {
    const type = valueOf(node, 'type');
    if (
        type === 'upload' &&
        valueOf(node, 'relationTo') === MEDIA &&
        isThis(valueOf(node, 'value'), id)
    ) {
        return true;
    }
    if (type === 'block') {
        const inside = valueOf(node, 'fields');
        const known = blocks.find(
            ({ slug }) => slug === valueOf(inside, 'blockType'),
        );
        return (
            known !== undefined &&
            hasPhoto(known.fields, inside as object, id, config)
        );
    }
    const children = valueOf(node, 'children');
    return (
        Array.isArray(children) &&
        children.some((child) => isInText(child, id, config))
    );
}

export function hasPhoto(
    fields: Field[],
    ref: object,
    id: PhotoId,
    config: SanitizedConfig,
): boolean {
    let isFound = false;
    traverseFields({
        callback: ({ field, ref: siblings }) => {
            if (isFound || !('name' in field) || field.name === undefined) {
                return isFound;
            }
            const value = valueOf(siblings, field.name);
            if (field.type === 'richText') {
                isFound = isInText(valueOf(value, 'root'), id, config);
            } else if (
                field.type === 'upload' &&
                field.relationTo === MEDIA
            ) {
                isFound = [value].flat().some((one) => isThis(one, id));
            }
            return isFound;
        },
        config,
        fields,
        fillEmpty: false,
        ref,
    });
    return isFound;
}

async function findPages(
    payload: Payload,
    id: PhotoId,
    req: PayloadRequest,
): Promise<string[]> {
    const { config } = payload;
    const places = new Set<string>();
    for (const { admin, fields, slug } of config.collections) {
        if (slug === MEDIA || slug.startsWith('payload-')) {
            continue;
        }
        for (const draft of [false, true]) {
            const { docs } = await payload.find({
                collection: slug,
                depth: 0,
                draft,
                pagination: false,
                req,
            });
            for (const doc of docs) {
                if (hasPhoto(fields, doc, id, config)) {
                    const name = valueOf(doc, admin.useAsTitle ?? 'id');
                    places.add(
                        typeof name === 'string' && name !== ''
                            ? name
                            : `${slug} ${doc.id}`,
                    );
                }
            }
        }
    }
    for (const { fields, label, slug } of config.globals) {
        for (const draft of [false, true]) {
            const data = await payload.findGlobal({
                depth: 0,
                draft,
                req,
                slug,
            });
            if (hasPhoto(fields, data, id, config)) {
                places.add(typeof label === 'string' ? label : slug);
            }
        }
    }
    return [...places];
}

function refuse(message: string): never {
    throw new APIError(message, 400, undefined, true);
}

async function askShop(id: PhotoId, payload: Payload): Promise<PhotoUse[]> {
    try {
        return await readPhotoUses(String(id));
    } catch (error) {
        payload.logger.error(
            { err: error },
            `Nobody knows whether photo ${id} is in use.`,
        );
        return refuse(NO_ANSWER);
    }
}

export const refuseUsedPhoto: CollectionBeforeDeleteHook = async ({
    id,
    req,
}) => {
    const { payload } = req;
    const inShop = await askShop(id, payload);
    const places = [
        ...inShop.map(({ name, place }) => PLACE_NAMES[place](name)),
        ...(await findPages(payload, id, req)),
    ];
    if (places.length === 0) {
        return;
    }
    const more = places.length - MOST_NAMED;
    const named = places.slice(0, MOST_NAMED).join(', ');
    refuse(
        `Deze foto is nog in gebruik bij: ${named}${more > 0 ? ` en nog ${more}` : ''}. Kies daar eerst een andere foto.`,
    );
};
