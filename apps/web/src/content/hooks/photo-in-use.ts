import { captureError } from '@minomarkt/observability/logger';
import type { PhotoUse } from '@minomarkt/shared/shapes/photos';
import type { PhotoPlace } from '@minomarkt/shared/values/photos';
import {
    APIError,
    type CollectionBeforeDeleteHook,
    type Field,
    type Payload,
    type PayloadRequest,
    type SanitizedConfig,
} from 'payload';
import { extractID } from 'payload/shared';

import {
    nodesIn,
    readAllContent,
    valueOf,
    walkFields,
} from '~/content/utilities/all-content';
import { readPhotoUses } from '~/content/utilities/ask-shop-about-photo';

type PhotoId = number | string;

const MEDIA = 'media';
const MOST_NAMED = 5;

const NO_ANSWER =
    'We kunnen nu niet nakijken of een gerecht dit bestand gebruikt. Probeer het zo nog eens.';

const PLACE_NAMES: Readonly<Record<PhotoPlace, (name: string) => string>> = {
    category: (name) => `de categorie ${name}`,
    company: () => 'het logo van de winkel',
    product: (name) => name,
    restaurant: () => 'de foto van de winkel',
};

function isThis(value: unknown, id: PhotoId): boolean {
    const one = valueOf(value, 'id') ?? value;
    return (
        (typeof one === 'number' || typeof one === 'string') &&
        String(extractID(one)) === String(id)
    );
}

function relationOf(node: unknown): unknown {
    return valueOf(node, 'type') === 'upload'
        ? node
        : valueOf(valueOf(node, 'fields'), 'doc');
}

export function hasPhoto(
    fields: Field[],
    data: object,
    id: PhotoId,
    config: SanitizedConfig,
): boolean {
    let isFound = false;
    walkFields(fields, data, { config }, (field, value) => {
        if (field.type === 'richText') {
            isFound ||= nodesIn(valueOf(value, 'root'))
                .map(relationOf)
                .some(
                    (relation) =>
                        valueOf(relation, 'relationTo') === MEDIA &&
                        isThis(valueOf(relation, 'value'), id),
                );
        } else if (field.type === 'upload' && field.relationTo === MEDIA) {
            isFound ||= [value].flat().some((one) => isThis(one, id));
        }
    });
    return isFound;
}

async function findPages(
    payload: Payload,
    id: PhotoId,
    req: PayloadRequest,
): Promise<string[]> {
    const places = [
        ...(await readAllContent(payload, false, req)),
        ...(await readAllContent(payload, true, req)),
    ];
    const names = places
        .filter(({ data, fields }) =>
            hasPhoto(fields, data, id, payload.config),
        )
        .map(({ name }) => name);
    return [...new Set(names)];
}

function refuse(message: string): never {
    throw new APIError(message, 400, undefined, true);
}

async function askShop(id: PhotoId): Promise<PhotoUse[]> {
    try {
        return await readPhotoUses(String(id));
    } catch (error) {
        captureError(
            new Error('Nobody knows whether a photo is in use', {
                cause: error,
            }),
            { fields: { photo: id }, tag: 'photos' },
        );
        return refuse(NO_ANSWER);
    }
}

export const refuseUsedPhoto: CollectionBeforeDeleteHook = async ({
    id,
    req,
}) => {
    const { payload } = req;
    const asking = askShop(id);
    asking.catch(() => undefined);
    const inPages = await findPages(payload, id, req);
    const inShop = await asking;
    const places = [
        ...inShop.map(({ name, place }) => PLACE_NAMES[place](name)),
        ...inPages,
    ];
    if (places.length === 0) {
        return;
    }
    const more = places.length - MOST_NAMED;
    const named = places.slice(0, MOST_NAMED).join(', ');
    refuse(
        `Dit bestand is nog in gebruik bij: ${named}${more > 0 ? ` en nog ${more}` : ''}. Kies daar eerst iets anders.`,
    );
};
