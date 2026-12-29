import { ShopMode } from '@minomarkt/shared/mode';
import { createEnv } from '@t3-oss/env-nextjs';
import { PHASE_PRODUCTION_BUILD } from 'next/constants.js';
import { z } from 'zod';

const webAddress = z.url({ protocol: /^https?$/ });

export function isBuilding(): boolean {
    return process.env.NEXT_PHASE === PHASE_PRODUCTION_BUILD;
}

export const environment = createEnv({
    createFinalSchema: (shape) =>
        z
            .object(shape)
            .refine((read) => {
                const editor = URL.parse(read.CMS_ADDRESS)?.host;
                return ![read.SITE_ADDRESS, read.DASHBOARD_ADDRESS].some(
                    (address) =>
                        editor !== undefined &&
                        URL.parse(address)?.host === editor,
                );
            }, 'CMS_ADDRESS needs a host of its own.')
            .refine(
                (read) =>
                    (read.TURNSTILE_SITE_KEY === undefined) ===
                    (read.TURNSTILE_SECRET_KEY === undefined),
                'Set TURNSTILE_SITE_KEY and TURNSTILE_SECRET_KEY both, or neither.',
            ),
    emptyStringAsUndefined: true,
    experimental__runtimeEnv: {},
    server: {
        CMS_ADDRESS: webAddress,
        DASHBOARD_ADDRESS: webAddress,
        MEDUSA_PUBLISHABLE_KEY: z.string().min(1),
        MEDUSA_URL: webAddress,
        PAYLOAD_DATABASE_URL: z.url({ protocol: /^postgres(?:ql)?$/ }),
        PAYLOAD_SECRET: z.string().min(32),
        MEDIA_FOLDER: z.string().startsWith('/'),
        REDIS_URL: z.url({ protocol: /^rediss?$/ }),
        RENDER_URL: webAddress,
        SHOP_MODE: z.enum(ShopMode).optional(),
        SITE_ADDRESS: webAddress,
        SITE_KEY: z.string().min(32),
        SITE_URL: webAddress,
        TURNSTILE_SECRET_KEY: z.string().min(1).optional(),
        TURNSTILE_SITE_KEY: z.string().min(1).optional(),
    },
    skipValidation: isBuilding(),
});
