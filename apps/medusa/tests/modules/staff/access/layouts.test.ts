import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

import { Role } from '@minomarkt/shared/values/people';
import { describe, expect, it } from 'vitest';

import { findRule, LAYOUTS } from '~/api/rules/index';
import { hide, layoutFor } from '~/modules/staff/access/layouts';

const dashboard = path.join(
    path.dirname(
        createRequire(__filename).resolve('@medusajs/dashboard/package.json'),
    ),
    'src/components/layout',
);

function widgetsFor(zone: string, role: Role) {
    return (
        layoutFor(LAYOUTS, zone, role).default_configuration?.configuration
            .widgets ?? {}
    );
}

function hiddenFor(zone: string, role: Role): readonly string[] {
    return Object.entries(widgetsFor(zone, role))
        .filter(([, { hidden }]) => hidden)
        .map(([id]) => id);
}

describe('the menu', () => {
    it.each([
        'core:nav:/price-lists',
        'core:nav:/promotions',
        'core:nav:/btw',
        'core:nav:/inhoud',
        'core:nav:/kenmerken',
        'core:nav:/keuzes',
        'core:nav:/pakketten',
    ])('hides %s for staff only', (id) => {
        expect(hiddenFor('sidebar', Role.Staff)).toContain(id);
        expect(hiddenFor('sidebar', Role.Owner)).not.toContain(id);
    });

    it.each([
        ['sidebar', 'nav-child:/customers:/customer-groups'],
        ['sidebar', 'nav-child:/orders:/draft-orders'],
        ['sidebar', 'nav-child:/products:/collections'],
        ['sidebar', 'nav-child:/products:/product-options'],
        ['sidebar', 'nav-child:/promotions:/campaigns'],
        ['settings.sidebar', 'core:settings-nav:/settings/users'],
        ['settings.sidebar', 'core:settings-nav:/settings/refund-reasons'],
        ['settings.sidebar', 'core:settings-nav:/settings/return-reasons'],
        ['settings.sidebar', 'core:settings-nav:/settings/translations'],
        ['settings.sidebar', 'core:settings-nav:/settings/store'],
        ['settings.sidebar', 'core:settings-nav:/settings/regions'],
        ['settings.sidebar', 'core:settings-nav:/settings/workflows'],
    ])('hides in %s the item %s for everyone', (zone, id) => {
        for (const role of Object.values(Role)) {
            expect(hiddenFor(zone, role)).toContain(id);
        }
    });

    it('keeps the tags of dishes for the owner', () => {
        const tags = 'core:settings-nav:/settings/product-tags';
        expect(hiddenFor('settings.sidebar', Role.Staff)).toContain(tags);
        expect(hiddenFor('settings.sidebar', Role.Owner)).not.toContain(tags);
    });

    it('has one order, with pickup first', () => {
        const orders = Object.entries(widgetsFor('sidebar', Role.Owner))
            .flatMap(([id, { order }]) =>
                order === undefined ? [] : [{ id, order }],
            )
            .toSorted((one, other) => one.order - other.order)
            .map(({ id }) => id);
        expect(orders.slice(0, 2)).toEqual([
            'core:nav:/afhalen',
            'core:nav:/orders',
        ]);
        expect(widgetsFor('sidebar', Role.Staff)).toMatchObject({
            'core:nav:/afhalen': { order: 1 },
            'core:nav:/btw': { hidden: true },
        });
    });

    it("has no bell for staff, who may not read Medusa's notifications", () => {
        expect(hiddenFor('topbar', Role.Staff)).toContain('core:Notifications');
        expect(hiddenFor('topbar', Role.Owner)).toEqual([]);
    });

    it("leaves staff only the profile of Medusa's settings", () => {
        const code = readFileSync(
            path.join(dashboard, 'settings-layout/settings-layout.tsx'),
            'utf8',
        );
        const items = [...code.matchAll(/to: "(\/settings\/[\w-]+)"/g)].map(
            ([, address]) => `core:settings-nav:${address}`,
        );
        const notInstalled = new Set([
            'core:settings-nav:/settings/audit-logs',
            'core:settings-nav:/settings/policies',
            'core:settings-nav:/settings/property-labels',
            'core:settings-nav:/settings/roles',
        ]);
        const hidden = hiddenFor('settings.sidebar', Role.Staff);
        expect(
            items.filter((id) => !hidden.includes(id) && !notInstalled.has(id)),
        ).toEqual(['core:settings-nav:/settings/profile']);
    });
});

describe('the profile page', () => {
    it('starts with the sentence about the second step', () => {
        for (const role of Object.values(Role)) {
            expect(widgetsFor('profile.details', role)).toEqual({
                'widget:second-step-reason': { order: -1 },
            });
        }
    });
});

describe('a layout', () => {
    it('joins what the parts say about one page', () => {
        const all = Object.values(Role);
        const { default_configuration: found } = layoutFor(
            [
                { roles: all, widgets: hide('one'), zone: 'order.details' },
                {
                    roles: [Role.Owner],
                    widgets: { two: { order: 2 } },
                    zone: 'order.details',
                },
                { roles: all, widgets: hide('three'), zone: 'order.list' },
            ],
            'order.details',
            Role.Owner,
        );
        expect(found?.configuration.widgets).toEqual({
            one: { hidden: true },
            two: { order: 2 },
        });
    });

    it('is never a personal one, and cannot be saved', () => {
        const layout = layoutFor(LAYOUTS, 'sidebar', Role.Owner);
        expect(layout.personal_configuration).toBeNull();
        expect(layout.active_scope).toBe('default');
        for (const method of ['POST', 'DELETE']) {
            expect(
                findRule(method, '/admin/layouts/sidebar/configuration'),
            ).toBeNull();
        }
    });
});
