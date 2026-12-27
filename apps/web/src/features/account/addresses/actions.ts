'use server';

import { ProblemCode } from '@minomarkt/shared/problems';
import {
    type AddressInput,
    type FoundAddress,
    type MedusaAddress,
    type MedusaCustomer,
    PostcodeQuestion,
} from '@minomarkt/shared/shapes/addresses';
import { isProblem, type Refusal } from '@minomarkt/shared/shapes/answers';
import { Id } from '@minomarkt/shared/shapes/basics';
import * as z from 'zod';

import {
    addAddress,
    changeAddress,
    findAddress,
    readCustomer,
    removeAddress,
} from '~/server/shop';

import { type AddressAnswer, AddressResult } from './answers';
import {
    ADDRESS_TEXTS,
    AddressEntry,
    CheckedAddress,
    faultTextsOf,
} from './schema';

const ChosenAddress = z.object({ id: Id, owner: Id });
export type ChosenAddress = z.infer<typeof ChosenAddress>;

const SentAddress = z.object({
    entry: AddressEntry,
    id: Id.nullable(),
    owner: Id,
});
export type SentAddress = z.infer<typeof SentAddress>;

const REFUSED: AddressAnswer = { result: AddressResult.Refused };

function answerOf(answer: object | Refusal): AddressAnswer {
    if (!isProblem(answer)) {
        return { result: AddressResult.Done };
    }
    return answer.code === ProblemCode.NotAllowed
        ? { result: AddressResult.SignedOut }
        : REFUSED;
}

function hasSameTexts(saved: MedusaAddress, input: AddressInput): boolean {
    return ADDRESS_TEXTS.every(
        (name) => (saved[name] ?? '') === (input[name] ?? ''),
    );
}

async function asOwner(
    owner: Id,
    change: (customer: MedusaCustomer) => Promise<object | Refusal>,
): Promise<AddressAnswer> {
    const answer = await readCustomer();
    if (isProblem(answer)) {
        return answerOf(answer);
    }
    return answer.customer.id === owner
        ? answerOf(await change(answer.customer))
        : { result: AddressResult.OtherCustomer };
}

export async function submitAddress(sent: SentAddress): Promise<AddressAnswer> {
    const parsed = SentAddress.safeParse(sent);
    if (!parsed.success) {
        return REFUSED;
    }
    const { entry, id, owner } = parsed.data;
    const checked = CheckedAddress.safeParse(entry);
    if (!checked.success) {
        return {
            result: AddressResult.Faults,
            texts: faultTextsOf(checked.error),
        };
    }
    return asOwner(owner, (customer) => {
        const input = {
            ...checked.data,
            country_code: 'nl' as const,
            first_name: checked.data.first_name || (customer.first_name ?? ''),
            last_name: checked.data.last_name || (customer.last_name ?? ''),
        };
        if (id !== null) {
            return changeAddress(id, input);
        }
        const saved = customer.addresses.find((address) =>
            hasSameTexts(address, input),
        );
        if (saved === undefined) {
            return addAddress(input);
        }
        return input.is_default_shipping && !saved.is_default_shipping
            ? changeAddress(saved.id, { is_default_shipping: true })
            : Promise.resolve({ customer });
    });
}

export async function submitRemoval(
    chosen: ChosenAddress,
): Promise<AddressAnswer> {
    const parsed = ChosenAddress.safeParse(chosen);
    return parsed.success
        ? asOwner(parsed.data.owner, () => removeAddress(parsed.data.id))
        : REFUSED;
}

export async function submitDefault(
    chosen: ChosenAddress,
): Promise<AddressAnswer> {
    const parsed = ChosenAddress.safeParse(chosen);
    return parsed.success
        ? asOwner(parsed.data.owner, () =>
              changeAddress(parsed.data.id, { is_default_shipping: true }),
          )
        : REFUSED;
}

export async function searchAddress(
    question: PostcodeQuestion,
): Promise<FoundAddress | Refusal> {
    const parsed = PostcodeQuestion.safeParse(question);
    return parsed.success
        ? findAddress(parsed.data)
        : { code: ProblemCode.PostcodeInvalid, values: {} };
}
