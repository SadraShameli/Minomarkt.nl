import type {
    CollectionConfig,
    Condition,
    Field,
    SelectField,
    ValidateOptions,
} from 'payload';
import * as z from 'zod';

import { CONTENT_ACCESS } from '~/content/access';
import { LinkKind, linkTarget, newTab } from '~/content/fields/link';
import { photo } from '~/content/fields/photo';
import { toggle } from '~/content/fields/toggle';
import { VERSIONS_WITH_DRAFTS } from '~/content/utilities/versions';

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

function itemFields(): Field[] {
    return [
        {
            label: 'Tekst',
            localized: true,
            name: 'text',
            required: true,
            type: 'text',
        },
        ...linkTarget(true),
        newTab(),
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
                    localized: true,
                    name: 'overviewText',
                    type: 'text',
                },
                toggle({
                    condition: inMainMenu,
                    description:
                        'Toon alle gepubliceerde pakketten met hun foto in het submenu van dit item.',
                    label: 'Pakketten in submenu',
                    name: 'showPackages',
                    startsOn: false,
                }),
                toggle({
                    condition: goesToPageInMainMenu,
                    description:
                        'Toon de secties van het menu op de gekoppelde pagina als snelkoppelingen in het submenu van dit item.',
                    label: 'Menusecties in submenu',
                    name: 'showMenuSections',
                    startsOn: false,
                }),
                {
                    admin: { ...ITEM_ROW, condition: inMainMenu },
                    fields: [
                        ...itemFields(),
                        toggle({
                            condition: inMainMenu,
                            description:
                                'Zet deze link als laatste in het submenu, na de pakketten en categorieën.',
                            label: 'Link onderaan submenu',
                            name: 'atBottom',
                            startsOn: false,
                        }),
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
    ],
    labels: { plural: "Menu's", singular: 'Menu' },
    slug: 'menus',
    versions: VERSIONS_WITH_DRAFTS,
};
