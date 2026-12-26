import type { InferTypeOf, MedusaContainer } from '@medusajs/framework/types';
import type { Moment } from '@minomarkt/shared/shapes/basics';
import type { NamedPerson } from '@minomarkt/shared/shapes/staff';
import { PrivacyKind, PrivacyState } from '@minomarkt/shared/values/people';

import { ORDERS_MODULE } from '../../../modules/orders/index.ts';
import type { OrdersService } from '../../../modules/orders/service.ts';
import { PEOPLE_MODULE } from '../../../modules/people/index.ts';
import type { PrivacyRequest } from '../../../modules/people/models/privacy-request.ts';
import type { PeopleService } from '../../../modules/people/service.ts';
import { EraseResult, SourceStates } from '../erase-person.ts';
import { questionOf } from '../privacy-question.ts';
import { readOpenOrderIds } from './data-preview.ts';
import { findPersonData } from './person-data.ts';
import { readStaffNames } from './staff-names.ts';

export const PRIVACY_REQUESTS_PER_PAGE = 20;

type RequestRow = InferTypeOf<typeof PrivacyRequest>;

export interface PrivacyRequestForStaff {
    readonly askedAt: Moment;
    readonly contact: string | null;
    readonly doneAt: Moment | null;
    readonly id: string;
    readonly kind: PrivacyKind;
    readonly oldOrders: readonly string[];
    readonly person: NamedPerson | null;
    readonly sources: readonly {
        readonly erased: number;
        readonly isDone: boolean;
        readonly name: string;
    }[];
    readonly state: PrivacyState;
    readonly waitsFor: readonly string[];
}

export interface FoundPrivacyRequests {
    readonly requests: readonly PrivacyRequestForStaff[];
    readonly total: number;
}

async function readWaitsFor(
    scope: MedusaContainer,
    { contact, kind, state }: RequestRow,
): Promise<string[]> {
    if (
        kind !== PrivacyKind.Erase ||
        state !== PrivacyState.Waiting ||
        contact === null
    ) {
        return [];
    }
    const { person } = await findPersonData(scope, questionOf({ contact }));
    const open = await readOpenOrderIds(scope, person.orderIds);
    if (open.size === 0) {
        return [];
    }
    const records = await scope
        .resolve<OrdersService>(ORDERS_MODULE)
        .listOrderRecords(
            { order_id: [...open] },
            { select: ['id', 'visible_number'] },
        );
    return records.map((record) => String(record.visible_number));
}

export async function readPrivacyRequests(
    scope: MedusaContainer,
    page = 1,
): Promise<FoundPrivacyRequests> {
    const [rows, total] = await scope
        .resolve<PeopleService>(PEOPLE_MODULE)
        .listAndCountPrivacyRequests(
            {},
            {
                order: { created_at: 'DESC', id: 'DESC' },
                skip: (page - 1) * PRIVACY_REQUESTS_PER_PAGE,
                take: PRIVACY_REQUESTS_PER_PAGE,
            },
        );
    const names = await readStaffNames(
        scope,
        rows.map(({ person }) => person),
    );
    return {
        requests: await Promise.all(
            rows.map(async (row) => ({
                askedAt: row.created_at.toISOString(),
                contact: row.contact,
                doneAt: row.done_at?.toISOString() ?? null,
                id: row.id,
                kind: row.kind,
                oldOrders:
                    EraseResult.safeParse(row.result).data?.oldOrders ?? [],
                person:
                    row.person === null
                        ? null
                        : (names.get(row.person) ?? null),
                sources: Object.entries(
                    SourceStates.parse(row.source_states),
                ).flatMap(([name, state]) =>
                    state ? [{ name, ...state }] : [],
                ),
                state: row.state,
                waitsFor: await readWaitsFor(scope, row),
            })),
        ),
        total,
    };
}
