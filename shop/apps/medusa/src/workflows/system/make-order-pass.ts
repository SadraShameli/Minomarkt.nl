import { randomBytes } from 'node:crypto';

import type { MedusaContainer } from '@medusajs/framework/types';
import {
    createStep,
    createWorkflow,
    StepResponse,
    transform,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { Moment } from '@minomarkt/shared/shapes/basics';
import type { StaffPerson } from '@minomarkt/shared/shapes/staff';
import { Channel } from '@minomarkt/shared/values/people';
import {
    ActionResult,
    SettingGroup,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';
import * as z from 'zod';

import { readEnvironment } from '../../environment.ts';
import { throwProblem } from '../../lib/problem.ts';
import {
    askConfirmation,
    useConfirmation,
} from '../../modules/staff/access/confirm.ts';
import { actorOf, writeRefused } from '../../modules/staff/access/log.ts';
import {
    hashOrderPass,
    removeOrderPass,
    saveOrderPass,
} from '../../modules/system/order-pass.ts';
import { readSettings } from '../../modules/system/settings/read.ts';
import { logAction } from '../access/log-action.ts';

const CODE_BYTES = 32;
const PASS_PAGE = '/afrekenen/testbestelling/';
const EXPLANATION = [
    'Je krijgt een link waarmee je één bestelling kunt plaatsen. Voor alle anderen blijft bestellen uit.',
    'De link werkt 60 minuten. Een eerdere link stopt.',
];

export const OrderPassBody = z.strictObject({
    confirmation: z.string().min(1).max(200).optional(),
});

export type OrderPassBody = z.infer<typeof OrderPassBody>;

export interface OrderPassLink {
    readonly address: string;
    readonly until: Moment;
}

interface MakeOrderPassInput {
    readonly codeHash: string;
    readonly person: StaffPerson;
}

async function isOrderingOn(): Promise<boolean> {
    const { enabled } = await readSettings(SettingGroup.Ordering, {
        fresh: true,
    });
    return enabled;
}

function refuseWhileOn(): never {
    return throwProblem(ProblemCode.NotPossibleNow, {
        at: null,
        person: null,
        state: null,
    });
}

const savePassStep = createStep(
    'save-order-pass',
    async ({ codeHash, person }: MakeOrderPassInput, { container }) => {
        if (await isOrderingOn()) {
            refuseWhileOn();
        }
        const until = await saveOrderPass(container, {
            codeHash,
            staffId: person.id,
        });
        return new StepResponse({ until }, codeHash);
    },
    async (codeHash, { container }) => {
        if (codeHash) {
            await removeOrderPass(container, codeHash);
        }
    },
);

export const makeOrderPass = createWorkflow(
    'make-order-pass',
    (input: WorkflowData<MakeOrderPassInput>) => {
        const pass = savePassStep(input);
        logAction(
            transform(
                { input, pass },
                ({ input: { person }, pass: { until } }) => ({
                    action: StaffAction.OrderingPass,
                    channel: Channel.Dashboard,
                    details: { endsAt: until },
                    key: `${StaffAction.OrderingPass}:${until}`,
                    person: actorOf(person),
                    result: ActionResult.Done,
                    subject: null,
                }),
            ),
        );
        return new WorkflowResponse(pass);
    },
);

export async function startOrderPass(
    scope: MedusaContainer,
    person: StaffPerson,
    { confirmation }: OrderPassBody,
): Promise<OrderPassLink> {
    if (confirmation !== undefined) {
        await useConfirmation(scope, person, confirmation, {
            action: StaffAction.OrderingPass,
            channel: Channel.Dashboard,
        });
    }
    if (await isOrderingOn()) {
        await writeRefused(scope, actorOf(person), {
            action: StaffAction.OrderingPass,
            channel: Channel.Dashboard,
            details: { problem: ProblemCode.NotPossibleNow },
            subject: null,
        });
        refuseWhileOn();
    }
    if (confirmation === undefined) {
        return askConfirmation(
            scope,
            person,
            StaffAction.OrderingPass,
            {},
            EXPLANATION,
            { subject: null },
        );
    }
    const code = randomBytes(CODE_BYTES).toString('base64url');
    const { result } = await makeOrderPass(scope).run({
        input: { codeHash: hashOrderPass(code), person },
    });
    const address = new URL(PASS_PAGE, readEnvironment().SITE_ADDRESS);
    address.searchParams.set('code', code);
    return { address: address.href, until: result.until };
}
