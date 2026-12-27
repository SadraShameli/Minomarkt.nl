import { pathInWords } from '@minomarkt/shared/address-words';
import { DEFAULT_LOCALE } from '@minomarkt/shared/values/locale';
import {
    type CollectionSlug,
    type FieldHook,
    type PayloadRequest,
    type TextField,
    ValidationError,
} from 'payload';
import * as z from 'zod';

import { hasAddress } from '~/content/utilities/in-any-language';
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

function isInDutch({ locale }: PayloadRequest): boolean {
    return !locale || locale === DEFAULT_LOCALE;
}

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

function findRefusalByWords(address: string, dutch: string): string | null {
    const path = `/${address}/`;
    const known = pathInWords(path, DEFAULT_LOCALE);
    return known === path || known === `/${dutch}/`
        ? null
        : `"${address}" is in een andere taal het adres van "${known}". Kies een ander adres.`;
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
        return findRefusalByWords(address, address);
    }
    const screen = SCREEN_BLOCKS[`/${address}/`];
    if (screen !== undefined && hasBlock(blocks, screen)) {
        return null;
    }
    return `De webshop gebruikt "${first}" zelf. Kies een ander adres.`;
}

export function findLocalRefusal(
    address: string,
    dutch: string,
): string | null {
    const [first = ''] = dutch.split('/', 1);
    return dutch === routes.home || first === ARTICLES || isShopAddress(first)
        ? 'Het adres van deze pagina staat in elke taal vast. Laat dit veld leeg.'
        : findRefusalByWords(address, dutch);
}

function isLocalized(
    { payload }: PayloadRequest,
    collection: CollectionSlug,
): boolean {
    return payload.collections[collection].config.flattenedFields.some(
        (field) =>
            field.name === 'address' &&
            'localized' in field &&
            field.localized === true,
    );
}

async function readDutchAddress(
    req: PayloadRequest,
    collection: CollectionSlug,
    id: number | string,
): Promise<string> {
    const record = OwnerValues.nullish().parse(
        await req.payload.findByID({
            collection,
            depth: 0,
            disableErrors: true,
            draft: true,
            id,
            locale: DEFAULT_LOCALE,
            req,
        }),
    );
    return typeof record?.address === 'string' ? record.address : '';
}

async function findRefusalOfPage(
    req: PayloadRequest,
    address: string,
    blocks: unknown,
    ownId: number | string | undefined,
): Promise<string | null> {
    return isInDutch(req) || ownId === undefined
        ? findRefusal(address, blocks)
        : findLocalRefusal(
              address,
              await readDutchAddress(req, 'pages', ownId),
          );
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
            ...(isLocalized(req, collection)
                ? hasAddress(address)
                : { address: { equals: address } }),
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
                ? await findRefusalOfPage(req, value, data?.blocks, ownId)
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
    nameField: 'name' | 'title',
    description: string,
    localized: boolean,
): TextField {
    const fillAddress: FieldHook = ({ req, siblingData, value }) => {
        const typed = typeof value === 'string' ? clean(value) : '';
        if (typed !== '') {
            return typed;
        }
        if (localized && !isInDutch(req)) {
            return null;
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
        localized,
        name: 'address',
        type: 'text',
        unique: true,
    };
}

const IN_OTHER_LANGUAGES =
    'In een andere taal: het adres in de woorden van die taal, in gewone letters. Leeg: het Nederlandse adres.';

export function pageAddress(): TextField {
    return addressField(
        cleanAddress,
        'title',
        `Het deel achter de naam van de site, bijvoorbeeld over-ons. De homepage heeft alleen een /. Laat leeg om de titel te gebruiken. ${IN_OTHER_LANGUAGES}`,
        true,
    );
}

export function articleAddress(): TextField {
    return addressField(
        cleanName,
        'title',
        `Het laatste deel van het adres. Laat leeg om de naam te gebruiken. ${IN_OTHER_LANGUAGES}`,
        true,
    );
}

export function topicAddress(): TextField {
    return addressField(
        cleanName,
        'name',
        'Het laatste deel van het adres, in elke taal hetzelfde. Laat leeg om de naam te gebruiken.',
        false,
    );
}
