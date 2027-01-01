import { z } from 'zod';

const OverQuota = z.object({ message: z.string().regex(/quota exceeded/i) });
const WithCause = z.object({ cause: OverQuota });

export function isOverQuota(error: unknown): boolean {
    return (
        OverQuota.safeParse(error).success || WithCause.safeParse(error).success
    );
}
