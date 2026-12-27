import {
    type CollectionSlug,
    type FieldHook,
    type PayloadRequest,
    type TextField,
    ValidationError,
} from 'payload';
import * as z from 'zod';

import { PageBlock } from '~/content/utilities/screen-blocks';
import { isShopAddress } from '~/features/addresses/fixed-addresses';
import { folders, routes } from '~/lib/routes';

const HOME_COPY = 'home';
const ARTICLES = folders.article.slice(1);

const PLAIN_LETTERS: Readonly<Record<string, string>> = {
    æ: 'ae',
    đ: 'd',
    ı: 'i',
    ł: 'l',
    ø: 'o',
    œ: 'oe',
    ß: 'ss',
};

const SCREEN_BLOCKS: Readonly<Record<string, string>> = {
    [routes.account.index]: 'account-dashboard',
    [routes.cart]: 'cart',
    [routes.checkout.index]: 'checkout',
};

const Saved = z
    .object({ id: z.union([z.number(), z.string()]).optional() })
    .nullish();

const Blocks = z.array(z.looseObject({ blockType: z.string() })).catch([]);
const OwnerValues = z.record(z.string(), z.unknown());

function cleanPart(part: string): string {
    return part
        .replaceAll(/[\s.–—-]+/g, '-')
        .replaceAll(/[^a-z0-9_-]+/g, '')
        .replaceAll(/-{2,}/g, '-')
        .replaceAll(/^-|-$/g, '');
}

export function cleanAddress(text: string): string {
    const parts = text
        .toLowerCase()
        .replaceAll(/[æđıłøœß]/g, (letter) => PLAIN_LETTERS[letter] ?? '')
        .normalize('NFKD')
        .split('/')
        .map(cleanPart)
        .filter((part) => part !== '');
    if (parts.length === 0) {
        return text.trim() === routes.home ? routes.home : '';
    }
    return parts.join('/');
}

export function cleanName(text: string): string {
    return cleanAddress(text.replaceAll('/', ' '));
}

function hasBlock(blocks: unknown, slug: string): boolean {
    return Blocks.parse(blocks).some(({ blockType }) => blockType === slug);
}

export function findRefusal(address: string, blocks: unknown): string | null {
    if (address === routes.home) {
        return hasBlock(blocks, PageBlock.Home)
            ? null
            : 'De homepage heeft het blok "Homepage" nodig. Zet het terug.';
    }
    const [first = ''] = address.split('/', 1);
    if (first === ARTICLES && address !== ARTICLES) {
        return `Onder "${ARTICLES}" staan alleen artikelen. Kies een ander adres.`;
    }
    if (!isShopAddress(first)) {
        return null;
    }
    const screen = SCREEN_BLOCKS[`/${address}/`];
    if (screen !== undefined && hasBlock(blocks, screen)) {
        return null;
    }
    return `De webshop gebruikt "${first}" zelf. Kies een ander adres.`;
}

async function findOwner(
    req: PayloadRequest,
    collection: CollectionSlug,
    address: string,
    ownId?: number | string,
) {
    const { docs } = await req.payload.find({
        collection,
        depth: 0,
        limit: 1,
        req,
        where: {
            address: { equals: address },
            ...(ownId === undefined ? {} : { id: { not_equals: ownId } }),
        },
    });
    return docs[0];
}

const refuseTakenAddress: FieldHook = async ({
    collection,
    data,
    originalDoc,
    path,
    req,
    value,
}): Promise<unknown> => {
    if (collection === null || typeof value !== 'string' || value === '') {
        return value;
    }
    const ownId = Saved.parse(originalDoc)?.id;
    const owner = await findOwner(req, collection.slug, value, ownId);
    const name =
        owner && OwnerValues.parse(owner)[collection.admin.useAsTitle ?? 'id'];
    const refusal =
        owner === undefined
            ? collection.slug === 'pages'
                ? findRefusal(value, data?.blocks)
                : null
            : `"${String(name)}" heeft dit adres al. Kies een ander adres.`;
    if (refusal !== null) {
        throw new ValidationError(
            {
                collection: collection.slug,
                errors: [
                    { label: 'Adres', message: refusal, path: path.join('.') },
                ],
                req,
            },
            req.t,
        );
    }
    return value;
};

const findFreeAddress: FieldHook = async ({
    collection,
    req,
    value,
}): Promise<unknown> => {
    if (collection === null || typeof value !== 'string' || value === '') {
        return value;
    }
    const base = `${value === routes.home ? HOME_COPY : value}-kopie`;
    let address = base;
    let count = 1;
    while ((await findOwner(req, collection.slug, address)) !== undefined) {
        count += 1;
        address = `${base}-${count}`;
    }
    return address;
};

function addressField(
    clean: (text: string) => string,
    nameField: string,
    description: string,
): TextField {
    const fillAddress: FieldHook = ({ siblingData, value }) => {
        const typed = typeof value === 'string' ? clean(value) : '';
        if (typed !== '') {
            return typed;
        }
        const name: unknown = siblingData[nameField];
        return (typeof name === 'string' && cleanName(name)) || null;
    };
    return {
        admin: { description, position: 'sidebar' },
        hooks: {
            beforeChange: [refuseTakenAddress],
            beforeDuplicate: [findFreeAddress],
            beforeValidate: [fillAddress],
        },
        index: true,
        label: 'Adres',
        name: 'address',
        type: 'text',
        unique: true,
    };
}

export function pageAddress(): TextField {
    return addressField(
        cleanAddress,
        'title',
        'Het deel achter de naam van de site, bijvoorbeeld over-ons. De homepage heeft alleen een /. Laat leeg om de titel te gebruiken.',
    );
}

export function nameAddress(nameField: 'name' | 'title'): TextField {
    return addressField(
        cleanName,
        nameField,
        'Het laatste deel van het adres. Laat leeg om de naam te gebruiken.',
    );
}
