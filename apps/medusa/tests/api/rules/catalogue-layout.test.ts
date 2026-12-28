import { Role } from '@minomarkt/shared/values/people';
import { describe, expect, it } from 'vitest';

import { LAYOUTS } from '~/api/rules/index';
import { layoutFor } from '~/modules/staff/access/layouts';

const ORDERS = [
    [
        'widget:hidden-product',
        'widget:dish-photos',
        'widget:dish-price-vat',
        'widget:dish-offer',
        'widget:dish-stock-availability',
        'widget:dish-choices',
        'widget:dish-terms',
        'widget:dish-extras',
        'widget:dish-texts',
        'widget:dish-google',
        'widget:dish-versions',
    ],
    [
        'widget:dish-visibility',
        'widget:dish-preorder',
        'core:ProductOrganizationSection',
        'core:ProductAttributeSection',
    ],
];

describe('the page of a dish', () => {
    it.each(Object.values(Role))('has one fixed order for %s', (role) => {
        const widgets =
            layoutFor(LAYOUTS, 'product.details', role).default_configuration
                ?.configuration.widgets ?? {};
        for (const ids of ORDERS) {
            expect(
                ids.toSorted(
                    (one, other) =>
                        (widgets[one]?.order ?? 0) -
                        (widgets[other]?.order ?? 0),
                ),
            ).toEqual(ids);
            expect(ids.map((id) => widgets[id]?.order)).not.toContain(
                undefined,
            );
        }
    });
});
