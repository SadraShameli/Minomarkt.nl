import { buyerRows } from '@minomarkt/print/receipt/connector-data';
import { Buyer } from '@minomarkt/shared/shapes/receipt';
import { DocumentKind } from '@minomarkt/shared/values/order';

import { DOCUMENTS_MODULE } from '~/modules/documents/index';
import type { DocumentsService } from '~/modules/documents/service';
import { PRINTING_MODULE } from '~/modules/printing/index';
import type { PrintingService } from '~/modules/printing/service';

import {
    done,
    lines,
    momentText,
    part,
    type PersonSource,
    PersonSourceName,
} from './source';

const DOCUMENT_NAMES = {
    [DocumentKind.Invoice]: 'file.titles.invoice',
    [DocumentKind.Receipt]: 'file.titles.receipt',
    [DocumentKind.RefundReceipt]: 'file.titles.refundReceipt',
} as const satisfies Readonly<Record<DocumentKind, string>>;

export const documents: PersonSource = {
    erase: async (scope, { orderIds }) => {
        await scope
            .resolve<DocumentsService>(DOCUMENTS_MODULE)
            .forgetPerson(orderIds);
        await scope
            .resolve<PrintingService>(PRINTING_MODULE)
            .forgetPerson(orderIds);
        return done(orderIds.length);
    },
    export: async (scope, { orderIds }, words) => {
        const { t } = words;
        const rows = await scope
            .resolve<DocumentsService>(DOCUMENTS_MODULE)
            .listDocuments(
                { order_id: [...orderIds] },
                { order: { made_on: 'DESC' }, take: null },
            );
        return part(
            t('file.titles.documents'),
            rows.map(({ buyer_company: buyer, kind, made_on, number }) => ({
                lines: [
                    ...lines(words, { madeOn: momentText(words, made_on) }),
                    ...buyerRows(
                        { buyer: Buyer.nullable().parse(buyer) },
                        words.locale,
                    ),
                ],
                title: `${t(DOCUMENT_NAMES[kind])} ${number}`,
            })),
        );
    },
    name: PersonSourceName.Documents,
    tables: ['document', 'print_job'],
};
