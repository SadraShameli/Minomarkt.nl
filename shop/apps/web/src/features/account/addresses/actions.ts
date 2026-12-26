'use server';

import { ProblemCode } from '@minomarkt/shared/problems';
import {
    type FoundAddress,
    type MedusaCustomer,
    PostcodeQuestion,
} from '@minomarkt/shared/shapes/addresses';
import { isProblem, type Refusal } from '@minomarkt/shared/shapes/answers';
import { Id } from '@minomarkt/shared/shapes/basics';
import { redirect } from 'next/navigation';
import * as z from 'zod';

import {
    addAddress,
    changeAddress,
    findAddress,
    readCustomer,
    removeAddress,
} from '~/server/shop';

import { accountAddress, AccountSection } from '../frame/sections';
import { type AddressAnswer, AddressResult } from './answers';
import {
    AddressEntry,
    CheckedAddress,
    entryOf,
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

export interface AddressFormState {
    readonly answer: AddressAnswer | null;
    readonly entry: AddressEntry | null;
}

const REFUSED: AddressAnswer = { result: AddressResult.Refused };

function answerOf(answer: object | Refusal): AddressAnswer {
    if (!isProblem(answer)) {
        return { result: AddressResult.Done };
    }
    return answer.code === ProblemCode.NotAllowed
        ? { result: AddressResult.SignedOut }
        : REFUSED;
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

export async function submitAddress(
    sent: SentAddress,
): Promise<AddressAnswer> {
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
        return id === null ? addAddress(input) : changeAddress(id, input);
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

function readText(data: FormData, name: string): string {
    const value = data.get(name);
    return typeof value === 'string' ? value : '';
}

function entryFrom(data: FormData): AddressEntry {
    const names = Object.keys(entryOf(null));
    return AddressEntry.parse({
        ...Object.fromEntries(
            names.map((name) => [name, readText(data, name)]),
        ),
        is_default_shipping: data.has('is_default_shipping'),
    });
}

function chosenFrom(data: FormData): ChosenAddress {
    return { id: readText(data, 'id'), owner: readText(data, 'owner') };
}

export async function submitAddressWithoutScripts(
    _earlier: AddressFormState,
    data: FormData,
): Promise<AddressFormState> {
    const entry = entryFrom(data);
    const { id, owner } = chosenFrom(data);
    const answer = await submitAddress({ entry, id: id || null, owner });
    if (
        answer.result === AddressResult.Faults ||
        answer.result === AddressResult.Refused
    ) {
        return { answer, entry };
    }
    return redirect(accountAddress(AccountSection.Addresses));
}

export async function removeWithoutScripts(data: FormData): Promise<void> {
    await submitRemoval(chosenFrom(data));
    redirect(accountAddress(AccountSection.Addresses));
}

export async function makeDefaultWithoutScripts(
    data: FormData,
): Promise<void> {
    await submitDefault(chosenFrom(data));
    redirect(accountAddress(AccountSection.Addresses));
}
