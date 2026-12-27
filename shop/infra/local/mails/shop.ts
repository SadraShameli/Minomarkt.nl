import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import type { ShopDetails } from '@minomarkt/emails';

import { settings } from '@minomarkt/infra/start-data/data/settings';

const { name, phone, email, kvk, address, logo } = settings.company;

const LOGO_FILE = resolve(
    import.meta.dirname,
    `../../start-data/data/photos/${logo}.svg`,
);

export const shop: ShopDetails = {
    name,
    logoUrl: `data:image/svg+xml;base64,${readFileSync(LOGO_FILE, 'base64')}`,
    phone,
    email,
    kvk,
    address: {
        street: address.street,
        postcode: address.postcode,
        city: address.city,
    },
    siteUrl: 'https://winkel.example.test',
    dashboardUrl: 'https://dashboard.example.test',
};
