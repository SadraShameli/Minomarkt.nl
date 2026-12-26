import {
    createStep,
    createWorkflow,
    StepResponse,
    transform,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { dayOf } from '@minomarkt/shared/dates';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { SetVatRateInput } from '@minomarkt/shared/shapes/catalogue';
import { ActorKind, Role } from '@minomarkt/shared/values/people';
import {
    ActionResult,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';

import { throwProblem } from '../../lib/problem.ts';
import { LEDGER_MODULE } from '../../modules/ledger/index.ts';
import type { LedgerService } from '../../modules/ledger/service.ts';
import { logAction } from '../access/log-action.ts';

type PlannedRate = Pick<SetVatRateInput, 'rate' | 'validFrom' | 'vatClass'>;

interface SavedRate {
    readonly id: string;
    readonly before: { rate: number; person: string | null } | null;
}

const saveVatRate = createStep(
    'save-vat-rate',
    async (
        { actor, rate, validFrom, vatClass }: SetVatRateInput,
        { container },
    ) => {
        if (actor.kind !== ActorKind.Staff || actor.role !== Role.Owner) {
            throwProblem(ProblemCode.NotAllowed, {});
        }
        if (validFrom <= dayOf(new Date())) {
            throwProblem(ProblemCode.NotPossibleNow, {
                state: null,
                person: null,
                at: null,
            });
        }
        const ledger = container.resolve<LedgerService>(LEDGER_MODULE);
        const answer: PlannedRate = { rate, validFrom, vatClass };
        const person = actor.staffId;
        const [planned] = await ledger.listVatRates({
            class: vatClass,
            valid_from: validFrom,
        });
        if (!planned) {
            const { id } = await ledger.createVatRates({
                class: vatClass,
                rate,
                valid_from: validFrom,
                person,
            });
            const saved: SavedRate = { id, before: null };
            return new StepResponse(answer, saved);
        }
        const saved: SavedRate = {
            id: planned.id,
            before: { rate: planned.rate, person: planned.person },
        };
        if (planned.rate !== rate) {
            await ledger.updateVatRates({ id: planned.id, rate, person });
        }
        return new StepResponse(answer, saved);
    },
    async (saved, { container }) => {
        if (!saved) {
            return;
        }
        const ledger = container.resolve<LedgerService>(LEDGER_MODULE);
        await (saved.before
            ? ledger.updateVatRates({ id: saved.id, ...saved.before })
            : ledger.deleteVatRates(saved.id));
    },
);

export const setVatRate = createWorkflow(
    'set-vat-rate',
    (input: WorkflowData<SetVatRateInput>) => {
        const saved = saveVatRate(input);
        logAction(
            transform({ input, saved }, ({ input: asked, saved: planned }) => ({
                person: asked.actor,
                action: StaffAction.TaxRate,
                channel: asked.channel,
                subject: planned.validFrom,
                result: ActionResult.Done,
                details: {
                    vatClass: planned.vatClass,
                    rate: planned.rate,
                    startsOn: planned.validFrom,
                },
                key: asked.key,
            })),
        );
        return new WorkflowResponse(saved);
    },
);
