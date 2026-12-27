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
import type {
    PasswordSignInInput,
    SignedIn,
} from '@minomarkt/shared/shapes/sign-in';
import { SignInWay } from '@minomarkt/shared/values/people';

import { throwProblem } from '~/lib/problem';

import { cleanAddress, underAddressLocks } from './email-address.ts';
import { finishSignIn } from './finish-sign-in.ts';
import { findPassword, moveOldPassword } from './password-identity.ts';

const checkPasswordStep = createStep(
    'check-password-of-sign-in',
    async ({ email, password }: PasswordSignInInput, { container }) => {
        const right = await findPassword(container, email, password);
        return right
            ? new StepResponse(right)
            : throwProblem(ProblemCode.SignInFailed, {});
    },
);

const signIn = createWorkflow(
    'sign-in-with-password',
    (input: WorkflowData<PasswordSignInInput>) => {
        const right = checkPasswordStep(input);
        const authIdentityId = moveOldPassword({
            email: input.email,
            password: input.password,
            right,
        });
        const signedIn = finishSignIn.runAsStep({
            input: transform({ authIdentityId, input }, (given) => ({
                authIdentityId: given.authIdentityId,
                email: given.input.email,
                firstName: '',
                lastName: '',
                staySignedIn: given.input.staySignedIn,
                visitor: null,
                way: SignInWay.Password,
            })),
        });
        return new WorkflowResponse(signedIn);
    },
);

export async function signInWithPassword(
    scope: MedusaContainer,
    { email: typed, ...asked }: PasswordSignInInput,
): Promise<SignedIn> {
    const email = cleanAddress(typed);
    const { result } = await underAddressLocks(scope, [email], () =>
        signIn(scope).run({ input: { ...asked, email } }),
    );
    const { keepUntil, newAccount, token } = result;
    return { keepUntil, newAccount, token };
}
