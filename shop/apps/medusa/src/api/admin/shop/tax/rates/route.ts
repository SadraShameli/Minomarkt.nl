import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { dayOf } from '@minomarkt/shared/dates';
import { ProblemCode } from '@minomarkt/shared/problems';
import { SetVatRateInput } from '@minomarkt/shared/shapes/catalogue';
import type { StaffPerson } from '@minomarkt/shared/shapes/staff';
import { VatClass } from '@minomarkt/shared/values/order';
import { Channel } from '@minomarkt/shared/values/people';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { requireSameState, stateOf } from '~/workflows/catalogue/state-of';
import { throwProblem } from '../../../../../lib/problem.ts';
import { LEDGER_MODULE } from '../../../../../modules/ledger/index.ts';
import type { LedgerService } from '../../../../../modules/ledger/service.ts';
import {
    askConfirmation,
    useConfirmation,
} from '../../../../../modules/staff/access/confirm.ts';
import { actorOf } from '../../../../../modules/staff/access/log.ts';
import { requireStaff } from '../../../../../modules/staff/access/require-staff.ts';
import { shortDayText } from '../../../../../workflows/reports/read/view.ts';
import { readBody } from '../../../../../workflows/settings/input.ts';
import { setVatRate } from '../../../../../workflows/vat/set-vat-rate.ts';

const RATE_PARTS = 100;

const CLASS_NAMES = {
    [VatClass.Low]: 'lage tarief',
    [VatClass.High]: 'hoge tarief',
} as const satisfies Readonly<Record<VatClass, string>>;

const NewRate = SetVatRateInput.pick({
    rate: true,
    validFrom: true,
    vatClass: true,
});
type NewRate = z.infer<typeof NewRate>;

const AskedRate = NewRate.extend({ before: NewRate.shape.rate });

const RateBody = z.union([
    z.strictObject({ confirmation: z.string().min(1).max(200) }),
    NewRate,
]);

export interface StoredRate extends NewRate {
    readonly canChange: boolean;
}

function percentText(rate: number): string {
    return `${String(rate / RATE_PARTS).replace('.', ',')}%`;
}

export async function GET(
    { auth_context: auth, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<{ rates: StoredRate[] }>,
): Promise<void> {
    await requireStaff(scope, auth, StaffAction.TaxRate);
    const today = dayOf(new Date());
    const rows = await scope
        .resolve<LedgerService>(LEDGER_MODULE)
        .listVatRates({}, { order: { class: 'DESC', valid_from: 'DESC' } });
    response.set('cache-control', 'no-store, private').json({
        rates: rows.map((row) => ({
            canChange: row.valid_from > today,
            rate: row.rate,
            validFrom: row.valid_from,
            vatClass: row.class,
        })),
    });
}

async function askRate(
    { scope }: AuthenticatedMedusaRequest,
    person: StaffPerson,
    { rate, validFrom, vatClass }: NewRate,
): Promise<never> {
    if (validFrom <= dayOf(new Date())) {
        return throwProblem(ProblemCode.NotPossibleNow, {
            at: null,
            person: null,
            state: null,
        });
    }
    const before = await scope
        .resolve<LedgerService>(LEDGER_MODULE)
        .readRates(validFrom);
    return askConfirmation(
        scope,
        person,
        StaffAction.TaxRate,
        { before: before[vatClass], rate, validFrom, vatClass },
        [
            `Het ${CLASS_NAMES[vatClass]} gaat van ${percentText(before[vatClass])} naar ${percentText(rate)} vanaf ${shortDayText(validFrom)}.`,
            'Eerdere bestellingen houden hun btw.',
        ],
        { subject: validFrom },
    );
}

export async function POST(
    request: AuthenticatedMedusaRequest,
    response: MedusaResponse<NewRate>,
): Promise<void> {
    const { auth_context: auth, body, scope } = request;
    const person = await requireStaff(scope, auth, StaffAction.TaxRate);
    const asked = readBody(RateBody, body);
    if (!('confirmation' in asked)) {
        return askRate(request, person, asked);
    }
    const { before, ...confirmed } = AskedRate.parse(
        await useConfirmation(scope, person, asked.confirmation, {
            action: StaffAction.TaxRate,
            channel: Channel.Dashboard,
        }),
    );
    const now = await scope
        .resolve<LedgerService>(LEDGER_MODULE)
        .readRates(confirmed.validFrom);
    requireSameState(now[confirmed.vatClass], stateOf(before));
    const { result } = await setVatRate(scope).run({
        input: {
            ...confirmed,
            actor: actorOf(person),
            channel: Channel.Dashboard,
            key: asked.confirmation,
        },
    });
    response.json(result);
}
