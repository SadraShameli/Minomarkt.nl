import * as z from 'zod';

import { cleanPhone } from '../phone.ts';
import { CompanyForSite, SocialIcon } from '../shapes/site-settings.ts';
import { LONGEST_EMAIL } from '../values/lengths.ts';
import { HttpsAddress, orEmpty, RequiredText, ShortText } from './fields.ts';

const { shape } = CompanyForSite;
const address = shape.address.shape;

const COUNTRY = '+31';

const DutchPhone = ShortText.refine(
    (input) => cleanPhone(input)?.startsWith(COUNTRY) ?? false,
).overwrite((input) => cleanPhone(input)?.replace(COUNTRY, '0') ?? input);

export const CompanySettings = z.object({
    legalName: ShortText.default(''),
    logo: shape.logo.default(null),
    phone: orEmpty(DutchPhone),
    email: orEmpty(z.email().max(LONGEST_EMAIL)),
    kvk: orEmpty(z.string().regex(/^\d{8}$/)),
    vat: orEmpty(z.string().regex(/^NL\d{9}B\d{2}$/)),
    address: z
        .object({
            street: RequiredText.default(''),
            postcode: orEmpty(z.string().regex(/^[1-9]\d{3} ?[A-Za-z]{2}$/)),
            city: RequiredText.default(''),
            locality: ShortText.default(''),
            latitude: address.latitude.default(null),
            longitude: address.longitude.default(null),
        })
        .prefault({}),
    socials: z
        .array(
            z.object({
                name: RequiredText,
                url: HttpsAddress,
                icon: z.enum(SocialIcon).nullable(),
            }),
        )
        .default([]),
});

export type CompanySettings = z.infer<typeof CompanySettings>;
