import { model } from '@medusajs/framework/utils';
import { DocumentKind } from '@minomarkt/shared/values/order';

export const Document = model
    .define('document', {
        id: model.id({ prefix: 'doc' }).primaryKey(),
        number: model.text(),
        kind: model.enum(DocumentKind),
        order_id: model.text(),
        refund_id: model.text().nullable(),
        replaces_number: model.text().nullable(),
        buyer_company: model.json().nullable(),
        content: model.json(),
        fingerprint: model.text(),
        made_on: model.dateTime(),
    })
    .indexes([
        { on: ['kind', 'number'], unique: true },
        { on: ['order_id', 'kind'] },
        { on: ['refund_id'] },
    ]);
