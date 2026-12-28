import { dutchWords } from '@minomarkt/shared/address-words';
import { DEFAULT_LOCALE } from '@minomarkt/shared/values/locale';
import {
    type CollectionSlug,
    type FieldHook,
    type PayloadRequest,
    type TextField,
    ValidationError,
} from 'payload';
import * as z from 'zod';

import { requestIn } from '~/content/utilities/request-in';
import {
    PageBlock,
    SCREEN_BLOCKS,
} from '~/content/utilities/screen-blocks';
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

const FIXED_SCREENS: Readonly<Record<string, string>> = {
    [routes.account.index]: 'account-dashboard',
    [routes.cart]: 'cart',
    [routes.checkout.index]: 'checkout',
};

const Saved = z
    .object({ id: z.union([z.number(), z.string()]).optional() })
    .nullish();

const Blocks = z.array(z.looseObject({ blockType: z.string() })).catch([]);
const OwnerValues = z.record(z.string(), z.unknown());
const NameOfOwner = z.union([
    z.string(),
    z
        .object({ [DEFAULT_LOCALE]: z.string().nullish() })
        .transform((names) => names[DEFAULT_LOCALE] ?? ''),
]);

export function isInDutch({ locale }: PayloadRequest): boolean {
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
    const known = dutchWords(path);
    return known === path || known === `/${dutch}/`
        ? null
        : `"${address}" is al een adres van de pagina "${known}". Kies een ander adres.`;
}

function findRefusalOfScreens(address: string, blocks: unknown): string | null {
    const other = Object.entries(FIXED_SCREENS).find(
        ([path, slug]) => path !== `/${address}/` && hasBlock(blocks, slug),
    );
    if (other !== undefined) {
        return `Op deze pagina staat een blok dat alleen op "${other[0]}" werkt. Haal het hier weg.`;
    }
    const screens = SCREEN_BLOCKS.filter((slug) => hasBlock(blocks, slug));
    return screens.length > 1
        ? 'Op deze pagina staan twee blokken die elk de hele pagina vullen. Laat er een staan.'
        : null;
}

export function findRefusal(address: string, blocks: unknown): string | null {
    const refusalOfScreens = findRefusalOfScreens(address, blocks);
    if (refusalOfScreens !== null) {
        return refusalOfScreens;
    }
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
    const screen = FIXED_SCREENS[`/${address}/`];
    if (screen !== undefined && hasBlock(blocks, screen)) {
        return null;
    }
    return `De webshop gebruikt "${first}" zelf. Kies een ander adres.`;
}

function findLocalRefusal(address: string, dutch: string): string | null {
    const [first = ''] = dutch.split('/', 1);
    return dutch === routes.home || first === ARTICLES || isShopAddress(first)
        ? 'Het adres van deze pagina staat in elke taal vast. Laat dit veld leeg.'
        : findRefusalByWords(address, dutch);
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
            req: requestIn(req, DEFAULT_LOCALE),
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
        req: requestIn(req, 'all'),
        where: {
            address: { equals: address },
            ...(ownId !== undefined && { id: { not_equals: ownId } }),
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
        owner &&
        NameOfOwner.parse(
            OwnerValues.parse(owner)[collection.admin.useAsTitle ?? 'id'],
        );
    const refusal =
        owner === undefined
            ? collection.slug === 'pages'
                ? await findRefusalOfPage(req, value, data?.blocks, ownId)
                : null
            : `"${name}" heeft dit adres al. Kies een ander adres.`;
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

const AFTER_A_CHANGE =
    'Na een wijziging werken links naar het oude adres niet meer.';

export function pageAddress(): TextField {
    return addressField(
        cleanAddress,
        'title',
        `Het deel achter de naam van de site, bijvoorbeeld over-ons. De homepage heeft alleen een /. Laat leeg om de titel te gebruiken. ${IN_OTHER_LANGUAGES} ${AFTER_A_CHANGE}`,
        true,
    );
}

export function articleAddress(): TextField {
    return addressField(
        cleanName,
        'title',
        `Het laatste deel van het adres. Laat leeg om de naam te gebruiken. ${IN_OTHER_LANGUAGES} ${AFTER_A_CHANGE}`,
        true,
    );
}

export function topicAddress(): TextField {
    return addressField(
        cleanName,
        'name',
        `Het laatste deel van het adres, in elke taal hetzelfde. Laat leeg om de naam te gebruiken. ${AFTER_A_CHANGE}`,
        false,
    );
}
