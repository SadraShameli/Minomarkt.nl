import { createHash, randomUUID } from 'node:crypto';

import type { MedusaContainer } from '@medusajs/framework/types';
import {
    createStep,
    createWorkflow,
    StepResponse,
    transform,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { OutsideService } from '@minomarkt/shared/mode';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { GooglePermission } from '@minomarkt/shared/settings/google';
import type { StaffPerson } from '@minomarkt/shared/shapes/staff';
import { Channel } from '@minomarkt/shared/values/people';
import {
    ActionResult,
    SettingGroup,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';
import { captureException } from '@sentry/bun';
import type { Credentials } from 'google-auth-library';

import { makeClient, requireLeave } from '../../lib/google/client.ts';
import {
    fingerprintOfClient,
    type GoogleAccount,
    readAccount,
    saveConnection,
} from '../../lib/google/connection.ts';
import {
    asGoogleFault,
    GoogleAction,
    GoogleFault,
    throwGoogleFault,
} from '../../lib/google/errors.ts';
import { dropPending, takePending } from '../../lib/google/pending.ts';
import {
    ConnectionOutcome,
    permissionsIn,
} from '../../lib/google/permissions.ts';
import { readProblem, throwProblem } from '../../lib/problem.ts';
import {
    actorOf,
    writeLog,
    writeRefused,
} from '../../modules/staff/access/log.ts';
import { SYSTEM_MODULE } from '../../modules/system/index.ts';
import {
    type SavedSetting,
    SettingOutcome,
    type SystemService,
} from '../../modules/system/service.ts';
import { forgetSettings } from '../../modules/system/settings/read.ts';
import { logAction, type LogActionInput } from '../access/log-action.ts';

interface Returned {
    readonly person: StaffPerson;
    readonly sessionId: string;
    readonly state: string;
}

export interface FinishGoogleConnectionInput extends Returned {
    readonly code: string;
}

export interface GoogleReturn extends Returned {
    readonly code: string | null;
}

type Undo = Pick<SavedSetting, 'previous' | 'version'>;

async function exchangeCode(
    account: GoogleAccount,
    code: string,
    codeVerifier: string,
): Promise<Credentials> {
    try {
        const { tokens } = await makeClient(account).getToken({
            code,
            codeVerifier,
        });
        return tokens;
    } catch (error) {
        throw asGoogleFault(GoogleAction.Connect, error);
    }
}

const saveStep = createStep(
    'save-google-connection',
    async (
        { code, person, sessionId, state }: FinishGoogleConnectionInput,
        { container },
    ): Promise<StepResponse<{ given: GooglePermission[] }, Undo>> => {
        requireLeave(OutsideService.GoogleSignIn, GoogleAction.Connect);
        const account = await readAccount();
        const fingerprint = fingerprintOfClient(account);
        const verifier = await takePending(state, {
            fingerprint,
            sessionId,
            staffId: person.id,
        });
        if (verifier === null) {
            return throwProblem(ProblemCode.LinkUnknown, {});
        }
        const tokens = await exchangeCode(account, code, verifier);
        const refreshToken = tokens.refresh_token;
        const given = permissionsIn(tokens.scope ?? '');
        if (!refreshToken || given.length === 0) {
            return throwGoogleFault(
                GoogleAction.Connect,
                GoogleFault.WrongAnswer,
            );
        }
        const saved = await saveConnection(
            container.resolve<SystemService>(SYSTEM_MODULE),
            { fingerprint, given, person: person.id, refreshToken },
        );
        if (saved.outcome !== SettingOutcome.Saved) {
            throw new Error('The connection with Google was not saved');
        }
        const { previous, version } = saved;
        return new StepResponse({ given }, { previous, version });
    },
    async (undo, { container }) => {
        if (undo) {
            await container
                .resolve<SystemService>(SYSTEM_MODULE)
                .undoSettingChange(SettingGroup.Google, undo);
            forgetSettings(SettingGroup.Google);
        }
    },
);

function keyOf(state: string): string {
    const hash = createHash('sha256').update(state).digest('hex');
    return `${StaffAction.GoogleConnect}:${hash}`;
}

export const finishGoogleConnection = createWorkflow(
    'finish-google-connection',
    (input: WorkflowData<FinishGoogleConnectionInput>) => {
        const saved = saveStep(input);
        logAction(
            transform(
                { input, saved },
                ({ input: { person, state }, saved }): LogActionInput => ({
                    action: StaffAction.GoogleConnect,
                    channel: Channel.Dashboard,
                    details: { permission: saved.given.join(':') },
                    key: keyOf(state),
                    person: actorOf(person),
                    result: ActionResult.Done,
                    subject: null,
                }),
            ),
        );
        return new WorkflowResponse(saved);
    },
);

async function writeUnfinished(
    scope: MedusaContainer,
    person: StaffPerson,
    result: typeof ActionResult.Cancelled | typeof ActionResult.Failed,
): Promise<void> {
    await writeLog(scope, {
        action: StaffAction.GoogleConnect,
        channel: Channel.Dashboard,
        details: {},
        key: randomUUID(),
        person: actorOf(person),
        result,
        subject: null,
    });
}

async function explainFault(
    scope: MedusaContainer,
    person: StaffPerson,
    error: unknown,
): Promise<ConnectionOutcome> {
    const problem = readProblem(error)?.code;
    if (problem === undefined) {
        captureException(error);
        await writeUnfinished(scope, person, ActionResult.Failed);
        return ConnectionOutcome.Failed;
    }
    await writeRefused(scope, actorOf(person), {
        action: StaffAction.GoogleConnect,
        channel: Channel.Dashboard,
        details: { problem },
        subject: null,
    });
    return ConnectionOutcome.LinkUnknown;
}

export async function finishConnection(
    scope: MedusaContainer,
    { code, ...returned }: GoogleReturn,
): Promise<ConnectionOutcome> {
    if (code === null) {
        await dropPending(returned.state);
        await writeUnfinished(scope, returned.person, ActionResult.Cancelled);
        return ConnectionOutcome.Cancelled;
    }
    try {
        await finishGoogleConnection(scope).run({
            input: { ...returned, code },
        });
        return ConnectionOutcome.Connected;
    } catch (error) {
        return explainFault(scope, returned.person, error);
    }
}
