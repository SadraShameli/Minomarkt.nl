import type { AfterErrorHook } from 'payload';

const HIDDEN_BY_PAYLOAD = 'Something went wrong.';
const UNKNOWN_ERROR =
    'Er ging iets mis en je wijziging is niet opgeslagen. Probeer het opnieuw.';

export const unknownErrorInDutch: AfterErrorHook = ({ result }) => {
    if (result?.errors[0]?.message !== HIDDEN_BY_PAYLOAD) {
        return;
    }
    return { response: { errors: [{ message: UNKNOWN_ERROR }] } };
};
