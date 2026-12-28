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
import type { Locale } from '@minomarkt/shared/values/locale';
import { SignInWay } from '@minomarkt/shared/values/people';

import { throwProblem } from '~/lib/problem';

import { cleanAddress, underAddressLocks } from './email-address';
import { finishSignIn } from './finish-sign-in';
import { findPassword } from './password-identity';

const checkPasswordStep = createStep(
    'check-password-of-sign-in',
    async ({ email, password }: PasswordSignInInput, { container }) => {
        const right = await findPassword(container, email, password);
        return right
            ? new StepResponse(right)
            : throwProblem(ProblemCode.SignInFailed, {});
    },
);

interface AskedSignIn extends PasswordSignInInput {
    readonly language: Locale;
}

const signIn = createWorkflow(
    'sign-in-with-password',
    (input: WorkflowData<AskedSignIn>) => {
        const right = checkPasswordStep(input);
        const signedIn = finishSignIn.runAsStep({
            input: transform({ input, right }, (given) => ({
                authIdentityId: given.right.authIdentityId,
                email: given.input.email,
                firstName: '',
                language: given.input.language,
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
    { email: typed, ...asked }: AskedSignIn,
): Promise<SignedIn> {
    const email = cleanAddress(typed);
    const { result } = await underAddressLocks(scope, [email], () =>
        signIn(scope).run({ input: { ...asked, email } }),
    );
    const { keepUntil, newAccount, token } = result;
    return { keepUntil, newAccount, token };
}
