import type {
    CollectionConfig,
    Condition,
    Field,
    SelectField,
    ValidateOptions,
} from 'payload';
import * as z from 'zod';

import { CONTENT_ACCESS } from '~/content/access/content';
import { LinkKind, linkTarget, newTab } from '~/content/fields/link';
import { oldRecord } from '~/content/fields/old-record';
import { photo } from '~/content/fields/photo';
import { VERSIONS_WITH_DRAFTS } from '~/content/versions';

export const MenuPlace = {
    Main: 'main',
    Footer: 'footer',
    Legal: 'legal',
} as const;

export type MenuPlace = (typeof MenuPlace)[keyof typeof MenuPlace];

const Place = z.enum(MenuPlace);

const MENU_NAMES: Readonly<Record<MenuPlace, string>> = {
    [MenuPlace.Main]: 'Hoofdmenu',
    [MenuPlace.Footer]: 'Menu onderaan de site',
    [MenuPlace.Legal]: 'Juridische links',
};

const inMainMenu: Condition = (data) => data.place === MenuPlace.Main;

const goesToPageInMainMenu: Condition = (data, siblingData) =>
    data.place === MenuPlace.Main && siblingData.kind === LinkKind.Page;

function switchField(
    name: string,
    label: string,
    description: string,
    condition: Condition,
): Field {
    return {
        admin: { condition, description },
        defaultValue: false,
        label,
        name,
        type: 'checkbox',
    };
}

function itemFields(): Field[] {
    return [
        { label: 'Tekst', name: 'text', required: true, type: 'text' },
        ...linkTarget(true),
        newTab(),
        {
            admin: {
                condition: inMainMenu,
                description:
                    'Deze zin wordt bewaard, maar staat nu nergens op de site.',
            },
            label: 'Beschrijving',
            name: 'description',
            type: 'textarea',
        },
        photo({
            condition: inMainMenu,
            description:
                'De foto bij deze link in het menu. Alleen een onderliggend item toont zijn foto.',
            label: 'Menuafbeelding',
        }),
    ];
}

const ITEM_LABELS = { plural: 'Items', singular: 'Item' };
const ITEM_ROW = {
    components: { RowLabel: '/content/admin/menu-item-label#MenuItemLabel' },
    initCollapsed: true,
};

export const menus: CollectionConfig = {
    access: CONTENT_ACCESS,
    admin: {
        defaultColumns: ['title', '_status', 'updatedAt'],
        useAsTitle: 'title',
    },
    disableDuplicate: true,
    fields: [
        {
            admin: { hidden: true },
            hooks: {
                beforeChange: [
                    ({ data }): string | null => {
                        const place = Place.safeParse(data?.place);
                        return place.success ? MENU_NAMES[place.data] : null;
                    },
                ],
            },
            label: 'Menu',
            name: 'title',
            type: 'text',
        },
        {
            admin: { isClearable: false },
            label: 'Plek',
            name: 'place',
            options: Object.entries(MENU_NAMES).map(([value, label]) => ({
                label,
                value,
            })),
            required: true,
            type: 'select',
            unique: true,
            validate: async (
                value: unknown,
                {
                    id,
                    req,
                }: ValidateOptions<unknown, unknown, SelectField, string>,
            ): Promise<string | true> => {
                const place = Object.values(MenuPlace).find(
                    (known) => known === value,
                );
                if (place === undefined) {
                    return 'Kies waar dit menu staat.';
                }
                const { totalDocs } = await req.payload.count({
                    collection: 'menus',
                    req,
                    where: {
                        place: { equals: place },
                        ...(id === undefined ? {} : { id: { not_equals: id } }),
                    },
                });
                return (
                    totalDocs === 0 ||
                    `Er is al een menu "${MENU_NAMES[place]}". Pas dat aan.`
                );
            },
        },
        {
            admin: ITEM_ROW,
            fields: [
                ...itemFields(),
                {
                    admin: {
                        condition: inMainMenu,
                        description:
                            'Voor een menu met onderliggende items. Laat leeg voor Bekijk alles.',
                    },
                    label: 'Tekst overzichtslink',
                    name: 'overviewText',
                    type: 'text',
                },
                switchField(
                    'showPackages',
                    'Pakketten in submenu',
                    'Toon alle gepubliceerde pakketten met hun foto in het submenu van dit item.',
                    inMainMenu,
                ),
                switchField(
                    'showMenuSections',
                    'Menusecties in submenu',
                    'Toon de secties van het menu op de gekoppelde pagina als snelkoppelingen in het submenu van dit item.',
                    goesToPageInMainMenu,
                ),
                {
                    admin: { ...ITEM_ROW, condition: inMainMenu },
                    fields: [
                        ...itemFields(),
                        switchField(
                            'atBottom',
                            'Link onderaan submenu',
                            'Zet deze link als laatste in het submenu, na de pakketten en categorieën.',
                            inMainMenu,
                        ),
                    ],
                    label: 'Onderliggende items',
                    labels: ITEM_LABELS,
                    name: 'children',
                    type: 'array',
                },
            ],
            label: 'Items',
            labels: ITEM_LABELS,
            name: 'items',
            type: 'array',
        },
        oldRecord(),
    ],
    labels: { plural: "Menu's", singular: 'Menu' },
    slug: 'menus',
    versions: VERSIONS_WITH_DRAFTS,
};
