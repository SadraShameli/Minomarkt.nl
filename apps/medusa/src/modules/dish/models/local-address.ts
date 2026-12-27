import { model } from '@medusajs/framework/utils';
import { AddressKind } from '@minomarkt/shared/values/catalogue';
import { Locale } from '@minomarkt/shared/values/locale';

export const LocalAddress = model
    .define('local_address', {
        id: model.id({ prefix: 'localaddr' }).primaryKey(),
        kind: model.enum(AddressKind),
        thing_id: model.text(),
        locale: model.enum(Locale),
        address: model.text(),
        is_current: model.boolean().default(true),
    })
    .indexes([
        { on: ['kind', 'locale', 'address'], unique: true },
        { on: ['thing_id'] },
    ]);
