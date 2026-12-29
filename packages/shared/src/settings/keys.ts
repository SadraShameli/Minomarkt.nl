import * as z from 'zod';

import { KeyText, orEmpty, ShortText } from './fields.ts';

const BirdSender = z.union([
    z.string().regex(/^(?=.*[A-Za-z])[A-Za-z0-9 _.-]{3,11}$/),
    z.string().regex(/^\+[1-9]\d{7,14}$/),
]);

export const KeysSettings = z.object({
    googleMapsPlaceId: ShortText.default(''),
    googleMapsPlaceName: ShortText.default(''),
    shopGoogleMapsPlaceId: ShortText.default(''),
    birdSender: BirdSender.default('MinoMarkt'),
    smsEnabled: z.boolean().default(false),
    mollieProfileId: orEmpty(z.string().regex(/^pfl_[A-Za-z0-9]+$/)),
});

export type KeysSettings = z.infer<typeof KeysSettings>;

export const KeysKeys = z.object({
    googleMapsKey: KeyText,
    postcodeKey: KeyText,
    postcodeSecret: KeyText,
    birdKey: KeyText.regex(/^bk_(eu1|us1)_/),
    mollieKey: KeyText.regex(/^(live|test)_/),
    lettermintKey: KeyText,
    lettermintTeamKey: KeyText,
    lettermintSigningSecret: KeyText,
});
