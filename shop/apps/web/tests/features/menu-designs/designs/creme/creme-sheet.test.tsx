import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';

import {
    CremeBody,
    CremeSheet,
} from '~/features/menu-designs/designs/creme/creme-sheet';

const BUSINESS = {
    addressLine: '',
    deliveryService: '',
    deliveryUrl: '',
    email: '',
    locality: '',
    logo: null,
    name: '',
    openingGroups: [],
    phone: '',
    siteHost: '',
    storePhoto: null,
    streetAndCity: '',
};

it.each([true, false])(
    'keeps the title on a low line, also when compact is %s',
    (isCompact) => {
        render(
            <CremeSheet
                body={CremeBody.Columns}
                business={BUSINESS}
                eyebrow=""
                isCompact={isCompact}
                title="Schotels"
            >
                {null}
            </CremeSheet>,
        );
        expect(
            screen
                .getByRole('heading', { name: 'Schotels' })
                .classList.contains('leading-[0.95]'),
        ).toBe(true);
    },
);
