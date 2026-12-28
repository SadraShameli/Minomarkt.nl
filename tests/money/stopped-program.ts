import { writeSync } from 'node:fs';

import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import { changeContact } from '@minomarkt/medusa/src/workflows/orders/change-contact';
import { changeOrder } from '@minomarkt/medusa/src/workflows/orders/change-order';
import { correctStep } from '@minomarkt/medusa/src/workflows/orders/correct-step';
import { delayOrder } from '@minomarkt/medusa/src/workflows/orders/delay-order';
import { moveOrder } from '@minomarkt/medusa/src/workflows/orders/move-order';
import { finishStoppedWork } from '@minomarkt/medusa/src/workflows/orders/whole-order';
import { startCancel } from '@minomarkt/medusa/src/workflows/refunds/cancel-order';
import { refundByHand } from '@minomarkt/medusa/src/workflows/refunds/refund-by-hand';
import { refundOrder } from '@minomarkt/medusa/src/workflows/refunds/refund-order';
import { makeReady } from '@minomarkt/medusa/src/workflows/staff-orders/staff-steps';
import { openScope } from '@minomarkt/medusa/tests/open-scope';

import { MEDUSA_FOLDER } from '../integration/places.ts';
import {
    type ActionToStop,
    type CallPoint,
    StoppedAction,
    StoppedProgram,
} from './stop-at.ts';
import { openDoorToMollie, watchDatabase } from './write-watch.ts';

const MOLLIE = 'MOLLIE_API_ENDPOINT';
const ERROR_OUTPUT = 2;

function stop(name: string): void {
    writeSync(ERROR_OUTPUT, `\n${name}\n`);
    process.kill(process.pid, 'SIGKILL');
}

function watchCall(
    scope: MedusaContainer,
    { call, service: name }: CallPoint['before'],
    work: () => void,
): void {
    const service = scope.resolve<Record<string, unknown>>(name);
    const real = service[call];
    if (typeof real !== 'function') {
        throw new TypeError(`Module ${name} has no function ${call}.`);
    }
    service[call] = (...given: unknown[]) => {
        work();
        const answer: unknown = Reflect.apply(real, service, given);
        return answer;
    };
}

function stopAtCall(
    scope: MedusaContainer,
    { after, before }: CallPoint,
): void {
    let left = after?.times ?? 0;
    watchCall(scope, before, () => {
        if (left === 0) {
            stop(`${before.service}.${before.call}`);
        }
    });
    if (after) {
        watchCall(scope, after, () => {
            left = Math.max(0, left - 1);
        });
    }
}

async function carryOut(
    scope: MedusaContainer,
    asked: ActionToStop,
): Promise<void> {
    switch (asked.action) {
        case StoppedAction.CancelOrder: {
            await startCancel(scope, asked.input);
            break;
        }
        case StoppedAction.ChangeContact: {
            await changeContact(scope, asked.input);
            break;
        }
        case StoppedAction.ChangeOrder: {
            await changeOrder(scope, asked.input);
            break;
        }
        case StoppedAction.CorrectStep: {
            await correctStep(scope).run({ input: asked.input });
            break;
        }
        case StoppedAction.DelayOrder: {
            await delayOrder(scope).run({ input: asked.input });
            break;
        }
        case StoppedAction.FinishStopped: {
            await finishStoppedWork(scope).run({ input: asked.input });
            break;
        }
        case StoppedAction.MakeReady: {
            await makeReady(scope).run({ input: asked.input });
            break;
        }
        case StoppedAction.MoveOrder: {
            await moveOrder(scope).run({ input: asked.input });
            break;
        }
        case StoppedAction.RefundByHand: {
            await refundByHand(scope, asked.input);
            break;
        }
        case StoppedAction.RefundOrder: {
            await refundOrder(scope, asked.input);
            break;
        }
    }
}

const { asked, point, settings } = StoppedProgram.parse(await Bun.stdin.json());

let isStarted = false;
let writes = 0;

function countWrite(name: string): void {
    if (!isStarted) {
        return;
    }
    writes += 1;
    if ('write' in point && writes === point.write) {
        stop(name);
    }
}

const { scope } = await openScope(MEDUSA_FOLDER, {
    ...settings,
    [MOLLIE]: openDoorToMollie(settings[MOLLIE] ?? '', countWrite),
});
if ('write' in point) {
    watchDatabase(
        scope.resolve(ContainerRegistrationKeys.PG_CONNECTION).client,
        countWrite,
    );
} else {
    stopAtCall(scope, point);
}

isStarted = true;
await carryOut(scope, asked);
process.exit(0);
