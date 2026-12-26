import type { CollectionConfig, GroupField } from 'payload';

import { CONTENT_ACCESS } from '~/content/access/content';
import { oldRecord } from '~/content/fields/old-record';
import { designs } from '~/content/lists/made';
import { VERSIONS_WITH_DRAFTS } from '~/content/versions';

export const MenuDesignKind = {
    Classic: 'classic',
    Creme: 'creme',
    Trifold: 'trifold',
    Table: 'table',
    GrillMenu: 'grillmenu',
    MenuCard: 'menucard',
} as const;

export type MenuDesignKind =
    (typeof MenuDesignKind)[keyof typeof MenuDesignKind];

const DESIGN_FIELD = 'design';

export const menuDesigns: CollectionConfig = {
    access: CONTENT_ACCESS,
    admin: {
        defaultColumns: ['name', DESIGN_FIELD, 'on', '_status'],
        description:
            'De volgorde in deze lijst is de volgorde op het menubord. Sleep een ontwerp om die te veranderen.',
        useAsTitle: 'name',
    },
    fields: [
        { label: 'Naam', name: 'name', required: true, type: 'text' },
        {
            admin: { isClearable: false },
            label: 'Ontwerp',
            name: DESIGN_FIELD,
            options: [
                { label: 'TV · Klassiek', value: MenuDesignKind.Classic },
                { label: 'TV · Crème', value: MenuDesignKind.Creme },
                {
                    label: 'Drukwerk · Tri-fold A4',
                    value: MenuDesignKind.Trifold,
                },
                {
                    label: 'Drukwerk · Tafelmenu A5',
                    value: MenuDesignKind.Table,
                },
                {
                    label: 'Drukwerk · Grill-menu A4',
                    value: MenuDesignKind.GrillMenu,
                },
                {
                    label: 'Drukwerk · Menukaart A4',
                    value: MenuDesignKind.MenuCard,
                },
            ],
            required: true,
            type: 'select',
        },
        {
            admin: {
                description:
                    'Zet dit uit om het ontwerp te bewaren zonder het te tonen.',
                position: 'sidebar',
            },
            defaultValue: true,
            label: 'Op het menubord',
            name: 'on',
            type: 'checkbox',
        },
        ...designs.map(
            ({ fields, label, slug }): GroupField => ({
                admin: { condition: (data) => data[DESIGN_FIELD] === slug },
                fields,
                label,
                name: slug,
                type: 'group',
            }),
        ),
        oldRecord(),
    ],
    labels: { plural: 'Menu-ontwerpen', singular: 'Menu-ontwerp' },
    orderable: true,
    slug: 'menu-designs',
    versions: VERSIONS_WITH_DRAFTS,
};
