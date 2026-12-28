import type { MedusaContainer } from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';
import { z } from 'zod';

const TAG = 'ended-customer-session';

const NumberedToken = z.object({
    exp: z.number(),
    jti: z.string().min(1),
});

function keyOf(number: string): string {
    return `${TAG}:${number}`;
}

export async function endThisSession(
    scope: MedusaContainer,
    auth: unknown,
): Promise<void> {
    const { exp, jti } = NumberedToken.parse(auth);
    const secondsLeft = Math.ceil(exp - Date.now() / 1000);
    if (secondsLeft > 0) {
        await scope.resolve(Modules.CACHING).set({
            data: { isEnded: true },
            key: keyOf(jti),
            tags: [TAG],
            ttl: secondsLeft,
        });
    }
}

export async function isEnded(
    scope: MedusaContainer,
    auth: unknown,
): Promise<boolean> {
    const token = NumberedToken.safeParse(auth);
    return (
        token.success &&
        Boolean(
            await scope
                .resolve(Modules.CACHING)
                .get({ key: keyOf(token.data.jti) }),
        )
    );
}
