import {
    createStep,
    createWorkflow,
    StepResponse,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { OutsideService } from '@minomarkt/shared/mode';
import { DetailFault, ProblemCode } from '@minomarkt/shared/problems';
import type { StaffPerson } from '@minomarkt/shared/shapes/staff';
import { CodeChallengeMethod } from 'google-auth-library';

import { isPretend, makeClient, requireLeave } from '../../lib/google/client.ts';
import {
    fingerprintOfClient,
    type GoogleAccount,
    readAccount,
    returnAddress,
} from '../../lib/google/connection.ts';
import {
    GoogleAction,
    GoogleFault,
    readGoogleFault,
} from '../../lib/google/errors.ts';
import { dropPending, keepPending } from '../../lib/google/pending.ts';
import { GOOGLE_SCOPES } from '../../lib/google/permissions.ts';
import { PRETEND_CODE } from '../../lib/google/pretend-names.ts';
import { throwProblem } from '../../lib/problem.ts';

export interface StartGoogleConnectionInput {
    readonly person: StaffPerson;
    readonly sessionId: string;
}

export interface GoogleConnectionStart {
    readonly address: string;
}

async function readFilledAccount(): Promise<GoogleAccount> {
    try {
        return await readAccount();
    } catch (error) {
        const fault = readGoogleFault(error)?.fault;
        if (
            fault === GoogleFault.ClientMissing ||
            fault === GoogleFault.Unreadable
        ) {
            return throwProblem(ProblemCode.DetailsMissing, {
                fields: ['clientId', 'clientSecret'].map((field) => ({
                    fault: DetailFault.Required,
                    field,
                })),
            });
        }
        throw error;
    }
}

function pretendAddress(state: string): string {
    const address = new URL(returnAddress());
    address.search = new URLSearchParams({
        code: PRETEND_CODE,
        state,
    }).toString();
    return address.href;
}

const prepareStep = createStep(
    'prepare-google-connection',
    async ({ person, sessionId }: StartGoogleConnectionInput) => {
        requireLeave(OutsideService.GoogleSignIn, GoogleAction.Connect);
        const account = await readFilledAccount();
        const client = makeClient(account);
        const { codeChallenge, codeVerifier } =
            await client.generateCodeVerifierAsync();
        const state = await keepPending(
            {
                fingerprint: fingerprintOfClient(account),
                sessionId,
                staffId: person.id,
            },
            codeVerifier,
        );
        const address = isPretend()
            ? pretendAddress(state)
            : client.generateAuthUrl({
                  access_type: 'offline',
                  code_challenge: codeChallenge,
                  code_challenge_method: CodeChallengeMethod.S256,
                  prompt: 'consent',
                  scope: Object.values(GOOGLE_SCOPES),
                  state,
              });
        return new StepResponse({ address }, state);
    },
    async (state) => {
        if (state !== undefined) {
            await dropPending(state);
        }
    },
);

export const startGoogleConnection = createWorkflow(
    'start-google-connection',
    (input: WorkflowData<StartGoogleConnectionInput>) =>
        new WorkflowResponse(prepareStep(input)),
);
