import { ProblemCode } from '@minomarkt/shared/problems';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { PassedMessage } from '~/components/messages/passed-message';
import {
    detailsWithoutScripts,
    passwordChangeWithoutScripts,
} from '~/features/account/details/without-scripts';

const mocks = vi.hoisted(() => ({
    goWithMessages:
        vi.fn<
            (address: string, messages: readonly PassedMessage[]) => void
        >(),
    submitDetails: vi.fn(),
    submitGoogleEnd: vi.fn(),
    submitPasswordChange: vi.fn(),
}));

vi.mock('~/components/messages/pass-messages', () => mocks);
vi.mock('~/features/account/details/actions', () => mocks);

const DETAILS = '/account/bewerken/';

function form(fields: Readonly<Record<string, string>>): FormData {
    const data = new FormData();
    for (const [name, value] of Object.entries(fields)) {
        data.set(name, value);
    }
    return data;
}

beforeEach(() => {
    vi.resetAllMocks();
});

describe('saving details', () => {
    const typed = form({
        currentPassword: 'verzonnen woord',
        firstName: 'Noor',
        owner: 'cus_1',
    });

    it('says that they are saved', async () => {
        mocks.submitDetails.mockResolvedValue({
            newEmail: null,
            result: 'done',
        });
        await detailsWithoutScripts(null, typed);
        expect(mocks.goWithMessages).toHaveBeenCalledExactlyOnceWith(DETAILS, [
            { kind: 'success', text: 'Je gegevens zijn opgeslagen.' },
        ]);
    });

    it('gives back what was typed, without the password', async () => {
        const texts = { lastName: 'Achternaam is een verplicht veld.' };
        mocks.submitDetails.mockResolvedValue({ result: 'faults', texts });
        const state = await detailsWithoutScripts(null, typed);
        expect(state.texts).toEqual(texts);
        expect(state.entry).toMatchObject({
            currentPassword: '',
            firstName: 'Noor',
        });
    });
});

describe('changing the password', () => {
    const typed = {
        currentPassword: 'verzonnen woord',
        password: 'nieuw verzonnen',
        repeated: 'nieuw verzonnen',
    };

    async function change(fields: Readonly<Record<string, string>>) {
        await passwordChangeWithoutScripts('cus_1', form(fields));
        return mocks.goWithMessages.mock.calls[0]?.[1];
    }

    it('says that it is changed', async () => {
        mocks.submitPasswordChange.mockResolvedValue({ received: true });
        expect(await change(typed)).toEqual([
            { kind: 'success', text: 'Je wachtwoord is gewijzigd.' },
        ]);
    });

    it('sends nothing when the two differ', async () => {
        expect(await change({ ...typed, repeated: 'anders' })).toEqual([
            { kind: 'error', text: 'Wachtwoorden komen niet overeen.' },
        ]);
        expect(mocks.submitPasswordChange).not.toHaveBeenCalled();
    });

    it('says that the current one is wrong', async () => {
        mocks.submitPasswordChange.mockResolvedValue({
            code: ProblemCode.WrongPassword,
            values: {},
        });
        expect(await change(typed)).toEqual([
            {
                kind: 'error',
                text: 'Dit wachtwoord klopt niet. Probeer het opnieuw.',
            },
        ]);
    });
});
