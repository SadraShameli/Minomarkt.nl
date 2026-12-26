import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import {
    createStep,
    StepResponse,
    transform,
    when,
    type WorkflowData,
} from '@medusajs/framework/workflows-sdk';
import {
    createPaymentCollectionForCartWorkflow,
    createPaymentSessionsWorkflow,
} from '@medusajs/medusa/core-flows';
import { z } from 'zod';

import { MOLLIE_PROVIDER_ID } from '../../modules/mollie/index.ts';

export const CASH_PROVIDER_ID = 'pp_system_default';

export interface SessionOfCart {
    readonly cartId: string;
    readonly paysOnline: boolean;
}

const CartWithCollection = z.object({
    payment_collection: z.object({ id: z.string() }).nullish(),
});

const findPaymentCollection = createStep(
    'find-payment-collection',
    async ({ cartId }: SessionOfCart, { container }) => {
        const { data } = await container
            .resolve(ContainerRegistrationKeys.QUERY)
            .graph(
                {
                    entity: 'cart',
                    fields: ['payment_collection.id'],
                    filters: { id: cartId },
                },
                { throwIfKeyNotFound: true },
            );
        const cart = CartWithCollection.parse(data[0]);
        return new StepResponse({ id: cart.payment_collection?.id ?? null });
    },
);

export function openPaymentSession(input: WorkflowData<SessionOfCart>): void {
    const found = findPaymentCollection(input);
    const made = when(
        'cart-has-no-payment-collection',
        { found },
        (given) => given.found.id === null,
    ).then(() =>
        createPaymentCollectionForCartWorkflow.runAsStep({
            input: transform({ input }, (given) => ({
                cart_id: given.input.cartId,
            })),
        }),
    );
    createPaymentSessionsWorkflow.runAsStep({
        input: transform({ found, input, made }, (given) => ({
            payment_collection_id: given.found.id ?? given.made?.id ?? '',
            provider_id: given.input.paysOnline
                ? MOLLIE_PROVIDER_ID
                : CASH_PROVIDER_ID,
        })),
    });
}
