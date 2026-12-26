'use server';

import { ProblemCode } from '@minomarkt/shared/problems';
import {
    type FoundAddress,
    PostcodeQuestion,
} from '@minomarkt/shared/shapes/addresses';
import {
    isProblem,
    type Received,
    type Refusal,
} from '@minomarkt/shared/shapes/answers';

import {
    addAddress,
    changeAddress,
    findAddress,
    removeAddress,
} from '~/server/shop';

import type { AnotherCustomer } from '../form-answer';
import { forOwnerOfForm } from '../server/own-form';
import { addressOfEntry, OneAddress, SaveAddressForm } from './schema';

type AddressAnswer = AnotherCustomer | Received | Refusal;

const DONE: Received = { received: true };
const REFUSED: Refusal = { code: ProblemCode.Busy, values: {} };

export async function submitAddress(
    form: SaveAddressForm,
): Promise<AddressAnswer> {
    const input = SaveAddressForm.safeParse(form);
    if (!input.success) {
        return REFUSED;
    }
    const { addressId, customerId, entry } = input.data;
    return forOwnerOfForm(customerId, async (own) => {
        const address = addressOfEntry(entry, own);
        const answer = await (addressId === null
            ? addAddress(address)
            : changeAddress(addressId, address));
        return isProblem(answer) ? answer : DONE;
    });
}

export async function submitDefaultAddress(
    form: OneAddress,
): Promise<AddressAnswer> {
    const input = OneAddress.safeParse(form);
    if (!input.success) {
        return REFUSED;
    }
    const { addressId, customerId } = input.data;
    return forOwnerOfForm(customerId, async () => {
        const answer = await changeAddress(addressId, {
            is_default_shipping: true,
        });
        return isProblem(answer) ? answer : DONE;
    });
}

export async function submitRemovedAddress(
    form: OneAddress,
): Promise<AddressAnswer> {
    const input = OneAddress.safeParse(form);
    if (!input.success) {
        return REFUSED;
    }
    const { addressId, customerId } = input.data;
    return forOwnerOfForm(customerId, async () => {
        const answer = await removeAddress(addressId);
        return isProblem(answer) && answer.code !== ProblemCode.NotFound
            ? answer
            : DONE;
    });
}

export async function searchAddress(
    question: PostcodeQuestion,
): Promise<FoundAddress | Refusal> {
    const input = PostcodeQuestion.safeParse(question);
    return input.success
        ? findAddress(input.data)
        : { code: ProblemCode.PostcodeInvalid, values: {} };
}
