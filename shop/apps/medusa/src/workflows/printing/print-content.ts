import type { MedusaContainer } from '@medusajs/framework/types';
import { withPresent } from '@minomarkt/print/receipt/build-receipt';
import { printFingerprint } from '@minomarkt/print/receipt/fingerprint';
import type { Receipt } from '@minomarkt/shared/shapes/receipt';
import { DocumentKind } from '@minomarkt/shared/values/order';

import { ORDERS_MODULE } from '../../modules/orders/index.ts';
import type { OrdersService } from '../../modules/orders/service.ts';
import { mayPrint } from '../../modules/printing/job-machine.ts';
import { documentFor } from '../documents/make-document.ts';
import { readCustomerOrder } from '../orders/read/customer-order.ts';

export interface PrintContent {
    readonly fingerprint: string;
    readonly isPaid: boolean;
    readonly receipt: Receipt;
}

export async function readPrintContent(
    scope: MedusaContainer,
    orderId: string,
): Promise<PrintContent | null> {
    const [record] = await scope
        .resolve<OrdersService>(ORDERS_MODULE)
        .listOrderRecords({ order_id: orderId }, { take: 1 });
    if (!record || !mayPrint(record.state)) {
        return null;
    }
    const document = await documentFor(scope, {
        kind: DocumentKind.Receipt,
        orderId,
    });
    if (document === null) {
        return null;
    }
    const order = await readCustomerOrder(scope, orderId);
    const receipt = withPresent(document.content, order);
    return {
        fingerprint: printFingerprint(receipt),
        isPaid: order.openCents <= 0,
        receipt,
    };
}
