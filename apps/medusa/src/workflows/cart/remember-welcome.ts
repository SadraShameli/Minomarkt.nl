import {
    createStep,
    createWorkflow,
    StepResponse,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { RememberWelcomeInput } from '@minomarkt/shared/shapes/cart';

import { throwProblem } from '~/lib/problem';

import { readWelcomeCode } from './apply-remembered';
import { changeCartOnce, changeOf, REFRESH } from './change-cart';
import { readOpenSavedCart } from './read-cart';

const planRememberedWelcome = createStep(
    'plan-remembered-welcome',
    async ({ cartId }: RememberWelcomeInput, { container }) => {
        const [cart, code] = await Promise.all([
            readOpenSavedCart(container, cartId),
            readWelcomeCode(container),
        ]);
        return new StepResponse(
            changeOf(cart.id, {
                answer: code ?? throwProblem(ProblemCode.NotFound, {}),
                notes: { rememberedWelcome: true },
                refresh: REFRESH,
            }),
        );
    },
);

export const rememberWelcome = createWorkflow(
    'remember-welcome',
    (input: WorkflowData<RememberWelcomeInput>) => {
        const code = changeCartOnce(input, () => planRememberedWelcome(input));
        return new WorkflowResponse({ code });
    },
);
