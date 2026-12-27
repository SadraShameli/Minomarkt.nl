import * as z from 'zod';

export const SpamChallenge = z.object({
    parameters: z.object({
        algorithm: z.string(),
        nonce: z.string(),
        salt: z.string(),
        cost: z.number(),
        keyLength: z.number(),
        keyPrefix: z.string(),
        keySignature: z.string().optional(),
        memoryCost: z.number().optional(),
        parallelism: z.number().optional(),
        expiresAt: z.number().optional(),
        data: z
            .record(
                z.string(),
                z.union([z.string(), z.number(), z.boolean(), z.null()]),
            )
            .optional(),
    }),
    signature: z.string(),
});
export type SpamChallenge = z.infer<typeof SpamChallenge>;
