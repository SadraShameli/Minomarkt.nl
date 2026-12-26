import { DocumentKind } from '@minomarkt/shared/values/order';

import { DOCUMENTS_MODULE } from '../../../modules/documents/index.ts';
import type { DocumentsService } from '../../../modules/documents/service.ts';
import { PRINTING_MODULE } from '../../../modules/printing/index.ts';
import type { PrintingService } from '../../../modules/printing/service.ts';
import {
    done,
    lines,
    momentText,
    part,
    type PersonSource,
    PersonSourceName,
} from './source.ts';

const DOCUMENT_NAMES: Readonly<Record<DocumentKind, string>> = {
    [DocumentKind.Invoice]: 'Factuur',
    [DocumentKind.Receipt]: 'Bon',
    [DocumentKind.RefundReceipt]: 'Bon van een terugbetaling',
};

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
    export: async (scope, { orderIds }) => {
        const rows = await scope
            .resolve<DocumentsService>(DOCUMENTS_MODULE)
            .listDocuments(
                { order_id: [...orderIds] },
                { order: { made_on: 'DESC' }, take: null },
            );
        return part(
            'Bonnen en facturen',
            rows.map(({ buyer_company: buyer, kind, made_on, number }) => ({
                lines: lines({
                    'Gemaakt op': momentText(made_on),
                    Bedrijfsgegevens: buyer ? JSON.stringify(buyer) : null,
                }),
                title: `${DOCUMENT_NAMES[kind]} ${number}`,
            })),
        );
    },
    name: PersonSourceName.Documents,
    tables: ['document', 'print_job'],
};
