import type { SqlEntityManager } from '@medusajs/framework/mikro-orm/knex';
import type {
    Context,
    DAL,
    InferTypeOf,
    MedusaContainer,
} from '@medusajs/framework/types';
import { MedusaService } from '@medusajs/framework/utils';
import { forgetPersonOf } from '@minomarkt/print/receipt/build-receipt';
import {
    type DocumentReference,
    Receipt,
} from '@minomarkt/shared/shapes/receipt';
import { DocumentKind } from '@minomarkt/shared/values/order';

import { lockedTransaction } from '../../lib/locked-transaction.ts';
import { SmallLock } from '../../lib/locks.ts';
import { Document } from './models/document';
import { nextNumber, skipNumbers } from './numbering.ts';

type DocumentRow = InferTypeOf<typeof Document>;

export interface StoredDocument {
    readonly content: Receipt;
    readonly fingerprint: string;
    readonly id: string;
    readonly kind: DocumentKind;
    readonly number: string;
}

export interface DocumentSubject {
    readonly kind: DocumentKind;
    readonly orderId: string;
    readonly refundId: string | null;
}

export interface NewDocument extends DocumentSubject {
    readonly fingerprint: string;
    readonly write: (paper: {
        readonly madeOn: string;
        readonly number: string;
        readonly replaces: DocumentReference | null;
    }) => Receipt;
}

function toStored(row: DocumentRow): StoredDocument {
    return {
        content: Receipt.parse(row.content),
        fingerprint: row.fingerprint,
        id: row.id,
        kind: row.kind,
        number: row.number,
    };
}

export class DocumentsService extends MedusaService({
    Document,
}) {
    protected readonly baseRepository_: DAL.RepositoryService;

    constructor(container: { baseRepository: DAL.RepositoryService }) {
        super(container);
        this.baseRepository_ = container.baseRepository;
    }

    makeDocument(
        scope: MedusaContainer,
        { fingerprint, write, ...subject }: NewDocument,
    ): Promise<StoredDocument> {
        const { kind, orderId, refundId } = subject;
        return lockedTransaction(
            scope,
            SmallLock.document(kind),
            this.baseRepository_,
            async (context) => {
                const last = await this.findLast(subject, context);
                if (
                    last !== null &&
                    (refundId !== null || last.fingerprint === fingerprint)
                ) {
                    return last;
                }
                const now = new Date();
                const number = await nextNumber(
                    this.managerOf(context),
                    kind,
                    now,
                );
                const content = write({
                    madeOn: now.toISOString(),
                    number,
                    replaces:
                        last === null
                            ? null
                            : {
                                  madeOn: last.content.madeOn,
                                  number: last.number,
                              },
                });
                const row = await this.createDocuments(
                    {
                        buyer_company: content.buyer,
                        content,
                        fingerprint,
                        kind,
                        made_on: now,
                        number,
                        order_id: orderId,
                        refund_id: refundId,
                        replaces_number: last?.number ?? null,
                    },
                    context,
                );
                return toStored(row);
            },
        );
    }

    async skipNumbers(scope: MedusaContainer, skipped: number): Promise<void> {
        for (const kind of Object.values(DocumentKind)) {
            await lockedTransaction(
                scope,
                SmallLock.document(kind),
                this.baseRepository_,
                (context) =>
                    skipNumbers(
                        this.managerOf(context),
                        kind,
                        new Date(),
                        skipped,
                    ),
            );
        }
    }

    async findLast(
        { kind, orderId, refundId }: DocumentSubject,
        context: Context = {},
    ): Promise<StoredDocument | null> {
        const [row] = await this.listDocuments(
            { kind, order_id: orderId, refund_id: refundId },
            { order: { made_on: 'DESC', number: 'DESC' }, take: 1 },
            context,
        );
        return row ? toStored(row) : null;
    }

    async listReceipts(orderId: string): Promise<StoredDocument[]> {
        const rows = await this.listDocuments(
            { kind: DocumentKind.Receipt, order_id: orderId },
            { order: { made_on: 'ASC', number: 'ASC' } },
        );
        return rows.map(toStored);
    }

    async findOfOrder(
        orderId: string,
        id: string,
    ): Promise<StoredDocument | null> {
        const [row] = await this.listDocuments(
            { id, order_id: orderId },
            { take: 1 },
        );
        return row ? toStored(row) : null;
    }

    async forgetPerson(orderIds: readonly string[]): Promise<void> {
        if (orderIds.length === 0) {
            return;
        }
        const rows = await this.listDocuments({ order_id: [...orderIds] });
        await this.updateDocuments(
            rows.map((row) => ({
                content: forgetPersonOf(toStored(row).content),
                id: row.id,
            })),
        );
    }

    private managerOf({
        transactionManager,
    }: Context): Pick<SqlEntityManager, 'execute'> {
        if (!transactionManager) {
            throw new Error('A number is only given inside a transaction.');
        }
        return transactionManager as SqlEntityManager;
    }
}
