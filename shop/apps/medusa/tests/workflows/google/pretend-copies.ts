import { asValue } from '@medusajs/framework/awilix';
import {
    ContainerRegistrationKeys,
    createMedusaContainer,
    Modules,
} from '@medusajs/framework/utils';

import { SYSTEM_MODULE } from '~/modules/system/index';
import { pretendClaims } from '@minomarkt/medusa/tests/lib/pretend-claims';

export interface CopyRow {
    attempts: number;
    error: string | null;
    failing_since: Date | null;
    fingerprint: string | null;
    id: string;
    next_attempt_at: Date | null;
    sent_at: Date | null;
    service: string;
    subject: string;
    updated_at: Date;
}

export function makeRow(values: Partial<CopyRow> = {}): CopyRow {
    return {
        attempts: 0,
        error: null,
        failing_since: null,
        fingerprint: null,
        id: `outcopy_${values.subject}`,
        next_attempt_at: null,
        sent_at: null,
        service: 'merchant',
        subject: '',
        updated_at: new Date(),
        ...values,
    };
}

export function scopeWithCopies(rows: CopyRow[]) {
    const create = async (values: Partial<CopyRow>) => {
        rows.push(makeRow(values));
    };
    const scope = createMedusaContainer();
    scope.register({
        [ContainerRegistrationKeys.LOGGER]: asValue({
            error: () => undefined,
        }),
        [Modules.LOCKING]: asValue({
            execute: (_key: string, work: () => unknown) => work(),
        }),
        [SYSTEM_MODULE]: asValue({
            ...pretendClaims(rows, create),
            createOutsideCopies: create,
            listOutsideCopies: async (wanted: Partial<CopyRow>) =>
                rows.filter(
                    ({ service, subject }) =>
                        service === wanted.service &&
                        (wanted.subject === undefined ||
                            subject === wanted.subject),
                ),
            updateOutsideCopies: async ({
                id,
                ...values
            }: Partial<CopyRow>) => {
                Object.assign(rows.find((row) => row.id === id) ?? {}, values);
            },
        }),
    });
    return scope;
}
