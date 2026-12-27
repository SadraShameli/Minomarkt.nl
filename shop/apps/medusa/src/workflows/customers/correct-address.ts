import type {
    CustomerAddressDTO,
    MedusaContainer,
} from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';
import {
    createStep,
    createWorkflow,
    StepResponse,
    transform,
    when,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import {
    createCustomerAddressesWorkflow,
    deleteCustomerAddressesWorkflow,
    updateCustomerAddressesWorkflow,
} from '@medusajs/medusa/core-flows';
import { ProblemCode } from '@minomarkt/shared/problems';

import { refuseOtherState, stateOf } from '~/workflows/catalogue/state-of';
import { throwProblem } from '../../lib/problem.ts';
import {
    CorrectionWork,
    type CustomerAddressInput,
} from './correction-input.ts';
import { type CorrectionBase, logCorrection } from './correction-line.ts';

const COUNTRY = 'nl';

type StoredAddress = Pick<
    CustomerAddressDTO,
    'created_at' | 'id' | 'is_default_shipping'
>;

type AddressFields = Pick<
    CustomerAddressDTO,
    | 'address_1'
    | 'address_2'
    | 'address_name'
    | 'city'
    | 'company'
    | 'first_name'
    | 'is_default_shipping'
    | 'last_name'
    | 'phone'
    | 'postal_code'
>;

interface SaveAddressInput extends CorrectionBase {
    readonly address: CustomerAddressInput;
    readonly addressId: string | null;
    readonly names: { readonly first: string; readonly last: string };
    readonly seen: string | null;
}

interface RemoveAddressInput extends CorrectionBase {
    readonly addressId: string;
    readonly seen: string;
}

export async function readAddresses(
    scope: MedusaContainer,
    customerId: string,
): Promise<CustomerAddressDTO[]> {
    return scope
        .resolve(Modules.CUSTOMER)
        .listCustomerAddresses(
            { customer_id: customerId },
            { order: { created_at: 'DESC', id: 'DESC' } },
        );
}

export function savedStateOfAddress(address: AddressFields): string {
    return stateOf([
        address.address_1 ?? '',
        address.address_2 ?? '',
        address.address_name ?? '',
        address.city ?? '',
        address.company ?? '',
        address.first_name ?? '',
        address.is_default_shipping,
        address.last_name ?? '',
        address.phone ?? '',
        address.postal_code ?? '',
    ]);
}

export function requireSeenAddress<
    Address extends AddressFields & { readonly id: string },
>(
    addresses: readonly Address[],
    addressId: string,
    seen: string | null,
): Address {
    const address =
        addresses.find(({ id }) => id === addressId) ??
        throwProblem(ProblemCode.NotFound, {});
    refuseOtherState(savedStateOfAddress(address), seen);
    return address;
}

export function isDefaultAfterSaving(
    addresses: readonly Pick<StoredAddress, 'id' | 'is_default_shipping'>[],
    addressId: string | null,
    isWanted: boolean,
): boolean {
    return (
        isWanted ||
        !addresses.some(
            ({ id, is_default_shipping: isDefault }) =>
                isDefault && id !== addressId,
        )
    );
}

export function nextDefaultAfterRemoving(
    addresses: readonly Pick<StoredAddress, 'id' | 'is_default_shipping'>[],
    addressId: string,
): string | null {
    const others = addresses.filter(({ id }) => id !== addressId);
    return others.some(({ is_default_shipping: isDefault }) => isDefault)
        ? null
        : (others[0]?.id ?? null);
}

const planAddressStep = createStep(
    'plan-customer-address',
    async (
        { address, addressId, customerId, names, seen }: SaveAddressInput,
        { container },
    ) => {
        const addresses = await readAddresses(container, customerId);
        if (addressId !== null) {
            requireSeenAddress(addresses, addressId, seen);
        }
        return new StepResponse({
            ...address,
            country_code: COUNTRY,
            first_name: address.first_name || names.first,
            is_default_shipping: isDefaultAfterSaving(
                addresses,
                addressId,
                address.is_default_shipping,
            ),
            last_name: address.last_name || names.last,
        });
    },
);

export const correctAddress = createWorkflow(
    'correct-customer-address',
    (input: WorkflowData<SaveAddressInput>) => {
        const address = planAddressStep(input);
        const madeId = when(
            'the-address-is-new',
            { input },
            (given) => given.input.addressId === null,
        ).then(() => {
            const made = createCustomerAddressesWorkflow.runAsStep({
                input: transform({ address, input }, (given) => ({
                    addresses: [
                        {
                            ...given.address,
                            customer_id: given.input.customerId,
                        },
                    ],
                })),
            });
            return transform({ made }, (given) => given.made[0]?.id);
        });
        when(
            'the-address-is-known',
            { input },
            (given) => given.input.addressId !== null,
        ).then(() => {
            updateCustomerAddressesWorkflow.runAsStep({
                input: transform({ address, input }, (given) => ({
                    selector: { id: given.input.addressId ?? '' },
                    update: given.address,
                })),
            });
        });
        logCorrection(
            input,
            CorrectionWork.Address,
            transform({ input, madeId }, (given) => ({
                addressId: given.input.addressId ?? given.madeId,
            })),
        );
        return new WorkflowResponse(input.customerId);
    },
);

const planRemovalStep = createStep(
    'plan-removal-of-address',
    async (
        { addressId, customerId, seen }: RemoveAddressInput,
        { container },
    ) => {
        const addresses = await readAddresses(container, customerId);
        requireSeenAddress(addresses, addressId, seen);
        return new StepResponse({
            nextDefault: nextDefaultAfterRemoving(addresses, addressId),
        });
    },
);

export const removeAddress = createWorkflow(
    'remove-customer-address',
    (input: WorkflowData<RemoveAddressInput>) => {
        const plan = planRemovalStep(input);
        deleteCustomerAddressesWorkflow.runAsStep({
            input: { ids: [input.addressId] },
        });
        when(
            'another-address-becomes-the-default',
            { plan },
            (given) => given.plan.nextDefault !== null,
        ).then(() => {
            updateCustomerAddressesWorkflow.runAsStep({
                input: transform({ plan }, (given) => ({
                    selector: { id: given.plan.nextDefault ?? '' },
                    update: { is_default_shipping: true },
                })),
            });
        });
        logCorrection(
            input,
            CorrectionWork.RemoveAddress,
            transform({ input }, ({ input: { addressId } }) => ({ addressId })),
        );
        return new WorkflowResponse(input.customerId);
    },
);
