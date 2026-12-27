import { redirectsPlugin } from '@payloadcms/plugin-redirects';
import type { CollectionAfterChangeHook, Condition, Field } from 'payload';
import * as z from 'zod';

import { CONTENT_ACCESS } from '~/content/access/content';
import { ownAddress } from '~/content/fields/link';
import { shopItem } from '~/content/fields/shop-items';
import { refuseCircle } from '~/content/hooks/moved-addresses';
import {
    cleanOldAddress,
    MadeBy,
    REDIRECT_SHOP_ITEMS,
    RedirectPeriod,
    RedirectTarget,
} from '~/content/redirect-values';

const NO_OLD_ADDRESS =
    'Vul het oude adres in, bijvoorbeeld /oude-pagina/. De homepage kan geen doorverwijzing zijn.';

const Saved = z.object({ from: z.string(), on: z.boolean().nullish() });
const Goal = z.object({
    to: z.object({ type: z.string().nullish() }).nullish(),
});

function goesTo(target: RedirectTarget): Condition {
    return (_, siblingData) => siblingData.type === target;
}

const target: Field[] = [
    {
        admin: { layout: 'horizontal' },
        defaultValue: RedirectTarget.Content,
        enumName: 'redirect_target',
        label: 'Gaat naar',
        name: 'type',
        options: [
            {
                label: 'Pagina, artikel of onderwerp',
                value: RedirectTarget.Content,
            },
            { label: 'Iets uit de webshop', value: RedirectTarget.Shop },
            { label: 'Eigen adres', value: RedirectTarget.OwnAddress },
            {
                label: 'Nergens, dit is voorgoed weg',
                value: RedirectTarget.Gone,
            },
        ],
        required: true,
        type: 'radio',
    },
    {
        admin: { condition: goesTo(RedirectTarget.Content) },
        label: 'Pagina, artikel of onderwerp',
        name: 'reference',
        relationTo: ['pages', 'articles', 'topics'],
        required: true,
        type: 'relationship',
    },
    {
        admin: {
            condition: goesTo(RedirectTarget.Shop),
            isClearable: false,
        },
        enumName: 'redirect_shop_kind',
        label: 'Soort',
        name: 'shopKind',
        options: REDIRECT_SHOP_ITEMS.map(({ kind, label }) => ({
            label,
            value: kind,
        })),
        required: true,
        type: 'select',
    },
    ...REDIRECT_SHOP_ITEMS.map(({ kind, label }) =>
        shopItem({
            condition: (_, siblingData) =>
                siblingData.type === RedirectTarget.Shop &&
                siblingData.shopKind === kind,
            kind,
            label,
            name: kind,
            required: true,
        }),
    ),
    ownAddress(goesTo(RedirectTarget.OwnAddress)),
];

const forgetUnknownAddress: CollectionAfterChangeHook = async ({
    doc,
    req,
}) => {
    const { from, on } = Saved.parse(doc);
    if (on === true) {
        await req.payload.delete({
            collection: 'unknown-addresses',
            req,
            where: { address: { equals: from } },
        });
    }
};

export const redirects = redirectsPlugin({
    overrides: {
        access: CONTENT_ACCESS,
        admin: {
            defaultColumns: ['from', 'to.type', 'madeBy', 'on', 'updatedAt'],
            description:
                'Wie een oud adres opent, gaat vanzelf naar het nieuwe. Is iets voorgoed weg, dan haalt Google het adres sneller uit de resultaten.',
            listSearchableFields: ['from'],
            useAsTitle: 'from',
        },
        disableDuplicate: true,
        fields: ({ defaultFields }) => [
            {
                admin: {
                    description:
                        'Het adres dat niet meer bestaat, bijvoorbeeld /oude-pagina/.',
                },
                hooks: {
                    beforeValidate: [
                        ({ value }): unknown =>
                            typeof value === 'string'
                                ? cleanOldAddress(value)
                                : value,
                    ],
                },
                index: true,
                label: 'Oud adres',
                name: 'from',
                required: true,
                type: 'text',
                unique: true,
                validate: (value: unknown) =>
                    (typeof value === 'string' &&
                        cleanOldAddress(value) !== '/') ||
                    NO_OLD_ADDRESS,
            },
            { fields: target, label: false, name: 'to', type: 'group' },
            ...defaultFields.filter(
                (field) => 'name' in field && field.name === 'type',
            ),
            {
                admin: {
                    description:
                        'Zet dit uit om de doorverwijzing te bewaren zonder dat hij werkt.',
                    position: 'sidebar',
                },
                defaultValue: true,
                label: 'Aan',
                name: 'on',
                type: 'checkbox',
            },
            {
                admin: { position: 'sidebar', readOnly: true },
                defaultValue: MadeBy.Owner,
                label: 'Gemaakt door',
                name: 'madeBy',
                options: [
                    { label: 'Eigenaar', value: MadeBy.Owner },
                    { label: 'Vanzelf', value: MadeBy.Itself },
                    { label: 'Verhuizing', value: MadeBy.Move },
                ],
                required: true,
                type: 'select',
            },
        ],
        hooks: {
            afterChange: [forgetUnknownAddress],
            beforeValidate: [refuseCircle],
        },
        labels: { plural: 'Doorverwijzingen', singular: 'Doorverwijzing' },
    },
    redirectTypeFieldOverride: {
        admin: {
            condition: (data) =>
                Goal.safeParse(data).data?.to?.type !== RedirectTarget.Gone,
            description:
                'Tijdelijk: Google houdt het oude adres in de resultaten, omdat het terugkomt.',
            isClearable: false,
        },
        defaultValue: RedirectPeriod.Lasting,
        label: 'Hoelang',
        options: [
            { label: 'Blijvend', value: RedirectPeriod.Lasting },
            { label: 'Tijdelijk', value: RedirectPeriod.Temporary },
        ],
    },
    redirectTypes: Object.values(RedirectPeriod),
});
