import { MedusaError } from '@medusajs/framework/utils';
import { z } from 'zod';

const ShortAtMedusa = z.object({
    code: z.literal(MedusaError.Codes.INSUFFICIENT_INVENTORY),
});

export async function againWhenShort<Result>(
    changeCart: () => Promise<Result>,
): Promise<Result> {
    try {
        return await changeCart();
    } catch (error) {
        if (!ShortAtMedusa.safeParse(error).success) {
            throw error;
        }
        return changeCart();
    }
}
