import {
    type AfterErrorHook,
    type CollectionAfterErrorHook,
    type PayloadRequest,
    ValidationError,
} from 'payload';
import * as z from 'zod';

const FILE_FIELD = 'file';

const DAMAGED_FILE =
    'Dit bestand is beschadigd, of er zit iets in dat niet mag. Sla het opnieuw op en probeer het nog eens.';

const RefusalWithoutLabel = z.object({
    data: z.object({
        errors: z
            .array(
                z.object({
                    label: z.undefined().optional(),
                    path: z.literal(FILE_FIELD),
                }),
            )
            .min(1),
    }),
});

export function refusedFile(
    req: PayloadRequest,
    message: string,
): ValidationError {
    return new ValidationError(
        { errors: [{ label: 'Bestand', message, path: FILE_FIELD }], req },
        req.t,
    );
}

export const refuseInDutch: CollectionAfterErrorHook = ({ error, req }) => {
    if (!RefusalWithoutLabel.safeParse(error).success) {
        return;
    }
    const { data, message, name } = refusedFile(req, DAMAGED_FILE);
    return { response: { errors: [{ data, message, name }] } };
};

const HIDDEN_BY_PAYLOAD = 'Something went wrong.';
const UNKNOWN_ERROR = 'Er ging iets mis. Probeer het opnieuw.';

export const unknownErrorInDutch: AfterErrorHook = ({ result }) => {
    if (result?.errors[0]?.message !== HIDDEN_BY_PAYLOAD) {
        return;
    }
    return { response: { errors: [{ message: UNKNOWN_ERROR }] } };
};
