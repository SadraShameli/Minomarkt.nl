import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';

import { Role } from '@minomarkt/shared/values/people';
import { describe, expect, it } from 'vitest';

import { LAYOUTS } from '../../../src/api/rules/index.ts';
import { layoutFor } from '../../../src/modules/staff/access/layouts.ts';

const dashboard = join(
    dirname(
        createRequire(__filename).resolve('@medusajs/dashboard/package.json'),
    ),
    'src',
);

const OWN_WIDGETS = [
    'order-status',
    'order-amounts',
    'order-messages-place',
    'order-prints',
    'order-history',
    'order-payments',
    'order-customer',
    'order-notes',
];

function sectionsIn(...files: readonly string[]): string[] {
    return files.flatMap((file) =>
        [
            ...readFileSync(join(dashboard, file), 'utf8').matchAll(
                /LayoutComposer\.Entry id="(\w+)"/g,
            ),
        ].map(([, id]) => `core:${id}`),
    );
}

function widgetsFor(zone: string, role: Role) {
    return Object.entries(
        layoutFor(LAYOUTS, zone, role).default_configuration?.configuration
            .widgets ?? {},
    );
}

function hiddenFor(zone: string, role: Role): string[] {
    return widgetsFor(zone, role)
        .filter(([, { hidden }]) => hidden)
        .map(([id]) => id)
        .toSorted();
}

describe.each(Object.values(Role))('what %s see of orders', (role) => {
    it('has nothing of Medusa on the page of an order', () => {
        const sections = sectionsIn(
            'routes/orders/order-detail/order-detail.tsx',
            'components/layout-composer/detail-page-defaults.tsx',
        ).filter((id) => id !== 'core:RequiredPermissionsSection');
        expect(sections).toHaveLength(12);
        expect(hiddenFor('order.details', role)).toEqual(sections.toSorted());
    });

    it('has our list in the place of the table of Medusa', () => {
        expect(hiddenFor('order.list', role)).toEqual(
            sectionsIn('routes/orders/order-list/order-list.tsx'),
        );
    });

    it('has our own sections in the order of the spec', () => {
        expect(
            widgetsFor('order.details', role)
                .filter(([, { order }]) => order !== undefined)
                .map(([id]) => id),
        ).toEqual(OWN_WIDGETS.map((id) => `widget:${id}`));
    });
});
