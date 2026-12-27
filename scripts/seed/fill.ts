import { ButtonLook } from '@minomarkt/web/src/content/fields/button';
import { FieldView, LinkKind } from '@minomarkt/web/src/content/fields/link';
import { ShopItemKind } from '@minomarkt/web/src/content/fields/shop-items';
import {
    type CollectionSlug,
    type Field,
    flattenAllFields,
    type FlattenedField,
    type RelationshipField,
    type UploadField,
} from 'payload';
import * as z from 'zod';

import type { ContentLink } from './pages.ts';
import { textOf } from './rich-text.ts';

export interface Finder {
    readonly record: (
        collection: CollectionSlug,
        key: string,
    ) => Promise<number>;
    readonly shopItem: (kind: ShopItemKind, key: string) => string;
}

type Values = Record<string, unknown>;

interface TargetValues {
    readonly article?: number;
    readonly category?: string;
    readonly kind: LinkKind;
    readonly package?: string;
    readonly page?: number;
    readonly url?: string;
}

const Keys = z.union([
    z.string().transform((key) => [key]),
    z.array(z.string()),
]);
const Kind = z.enum(ShopItemKind);
const Rows = z.array(z.unknown());
const Row = z.record(z.string(), z.unknown());

const Target: z.ZodType<ContentLink> = z.custom<ContentLink>(
    (value) => typeof value === 'object' && value !== null && 'kind' in value,
);
const Button = z.object({
    look: z.enum(['arrow', 'button']).optional(),
    text: z.string(),
    to: Target,
});

export async function targetValues(
    to: ContentLink,
    finder: Finder,
): Promise<TargetValues> {
    switch (to.kind) {
        case 'page': {
            return {
                kind: LinkKind.Page,
                page: await finder.record('pages', to.page),
            };
        }
        case 'article': {
            return {
                article: await finder.record('articles', to.article),
                kind: LinkKind.Article,
            };
        }
        case 'category': {
            return {
                category: finder.shopItem(ShopItemKind.Category, to.category),
                kind: LinkKind.Category,
            };
        }
        case 'package': {
            return {
                kind: LinkKind.Package,
                package: finder.shopItem(ShopItemKind.Package, to.package),
            };
        }
        case 'address': {
            return { kind: LinkKind.OwnAddress, url: to.address };
        }
    }
}

async function linkValues(value: unknown, finder: Finder): Promise<Values> {
    const { look, text, to } = Button.parse(value);
    return {
        ...(await targetValues(to, finder)),
        look: look === 'arrow' ? ButtonLook.Arrow : ButtonLook.Button,
        text,
    };
}

async function relationValues(
    { hasMany, relationTo }: RelationshipField | UploadField,
    value: unknown,
    finder: Finder,
): Promise<unknown> {
    if (typeof relationTo !== 'string') {
        throw new TypeError('A key names a record of one collection only.');
    }
    const ids = await Promise.all(
        Keys.parse(value).map((key) => finder.record(relationTo, key)),
    );
    return hasMany === true ? ids : ids[0];
}

function isLink(field: FlattenedField): boolean {
    return field.type === 'group' && field.custom?.view === FieldView.Link;
}

function asRow(value: unknown, fields: readonly FlattenedField[]): Values {
    const [first] = fields;
    if (typeof value === 'string') {
        return first === undefined ? {} : { [first.name]: value };
    }
    const link = fields.find(isLink);
    return link !== undefined && Button.safeParse(value).success
        ? { [link.name]: value }
        : Row.parse(value);
}

async function valueFor(
    field: FlattenedField,
    value: unknown,
    finder: Finder,
): Promise<unknown> {
    switch (field.type) {
        case 'array': {
            return Promise.all(
                Rows.parse(value).map((row) =>
                    fill(
                        field.fields,
                        asRow(row, field.flattenedFields),
                        finder,
                    ),
                ),
            );
        }
        case 'group': {
            return isLink(field)
                ? linkValues(value, finder)
                : fill(field.fields, Row.parse(value), finder);
        }
        case 'relationship':
        case 'upload': {
            return relationValues(field, value, finder);
        }
        case 'richText': {
            return textOf(...Keys.parse(value));
        }
        case 'text': {
            const kind = Kind.safeParse(field.custom?.shopItems);
            if (!kind.success) {
                return value;
            }
            const ids = Keys.parse(value).map((key) =>
                finder.shopItem(kind.data, key),
            );
            return field.hasMany === true ? ids : ids[0];
        }
        case 'select': {
            const named = field.options.find(
                (option) =>
                    typeof option !== 'string' && option.label === value,
            );
            return typeof named === 'object' ? named.value : value;
        }
        default: {
            return value;
        }
    }
}

function isEmpty(value: unknown): boolean {
    return (
        value === null ||
        value === undefined ||
        value === '' ||
        (Array.isArray(value) && value.length === 0)
    );
}

export async function fill(
    fields: Field[],
    data: Values,
    finder: Finder,
): Promise<Values> {
    const known = new Map(
        flattenAllFields({ fields }).map((field) => [field.name, field]),
    );
    const values: Values = {};
    for (const [name, value] of Object.entries(data)) {
        if (isEmpty(value)) {
            continue;
        }
        const field = known.get(name);
        if (field === undefined) {
            throw new Error(`There is no field ${name}.`);
        }
        values[field.name] = await valueFor(field, value, finder);
    }
    return values;
}

export async function fillAll(
    what: string,
    known: { readonly fields: Field[] } | undefined,
    data: Values,
    finder: Finder,
): Promise<Values> {
    if (known === undefined) {
        throw new Error(`There is no ${what}.`);
    }
    const { left, values } = await fill(known.fields, data, finder);
    if (left.length > 0) {
        throw new Error(`${what} has no field ${left.join(', ')}.`);
    }
    return values;
}
