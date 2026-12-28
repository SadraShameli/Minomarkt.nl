'use server';

import { isPhone } from '@minomarkt/shared/phone';
import { ProblemCode } from '@minomarkt/shared/problems';
import {
    type AddressInput,
    type FoundAddress,
    type MedusaAddress,
    PostcodeQuestion,
} from '@minomarkt/shared/shapes/addresses';
import { isProblem, type Refusal } from '@minomarkt/shared/shapes/answers';
import { Id, type Received } from '@minomarkt/shared/shapes/basics';
import { getTranslations } from 'next-intl/server';
import * as z from 'zod';

import {
    readCustomerOf,
    readCustomerWithAddressesOf,
} from '~/features/account/server/own';
import {
    addAddress,
    changeAddress,
    findAddress,
    removeAddress,
} from '~/server/shop';

import { ADDRESS_TEXTS, AddressEntry, checkedAddress } from './schema';

const ChosenAddress = z.object({ id: Id, owner: Id });
export type ChosenAddress = z.infer<typeof ChosenAddress>;

const SentAddress = z.object({
    entry: AddressEntry,
    id: Id.nullable(),
    owner: Id,
});
export type SentAddress = z.infer<typeof SentAddress>;

const REFUSED: Refusal = {
    code: ProblemCode.DetailsMissing,
    values: { fields: [] },
};

function hasSameTexts(saved: MedusaAddress, input: AddressInput): boolean {
    return ADDRESS_TEXTS.every(
        (name) => (saved[name] ?? '') === (input[name] ?? ''),
    );
}

async function asOwner<Customer extends object>(
    reading: Promise<Customer | Refusal>,
    change: (customer: Customer) => Promise<object | Refusal>,
): Promise<Received | Refusal> {
    const customer = await reading;
    if (isProblem(customer)) {
        return customer;
    }
    const answer = await change(customer);
    return isProblem(answer) ? answer : { received: true };
}

export async function submitAddress(
    sent: SentAddress,
): Promise<Received | Refusal> {
    const parsed = SentAddress.safeParse(sent);
    if (!parsed.success) {
        return REFUSED;
    }
    const { entry, id, owner } = parsed.data;
    const [account, signIn] = await Promise.all([
        getTranslations('account'),
        getTranslations('signIn'),
    ]);
    const checked = checkedAddress({ account, signIn }, isPhone).safeParse(
        entry,
    );
    if (!checked.success) {
        return REFUSED;
    }
    return asOwner(readCustomerWithAddressesOf(owner), (customer) => {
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
): Promise<Received | Refusal> {
    const parsed = ChosenAddress.safeParse(chosen);
    if (!parsed.success) {
        return REFUSED;
    }
    const { id, owner } = parsed.data;
    return asOwner(readCustomerOf(owner), async () => {
        const answer = await removeAddress(id);
        return isProblem(answer) && answer.code === ProblemCode.NotFound
            ? { received: true }
            : answer;
    });
}

export async function submitDefault(
    chosen: ChosenAddress,
): Promise<Received | Refusal> {
    const parsed = ChosenAddress.safeParse(chosen);
    return parsed.success
        ? asOwner(readCustomerOf(parsed.data.owner), () =>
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
