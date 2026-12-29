import { ShopMode } from '@minomarkt/shared/mode';
import { createEnv } from '@t3-oss/env-nextjs';
import { PHASE_PRODUCTION_BUILD } from 'next/constants.js';
import { z } from 'zod';

const webAddress = z.url({ protocol: /^https?$/ });

export function isBuilding(): boolean {
    return process.env.NEXT_PHASE === PHASE_PRODUCTION_BUILD;
}

export const environment = createEnv({
    emptyStringAsUndefined: true,
    experimental__runtimeEnv: {},
    server: {
        ALTCHA_SECRET: z.string().min(32),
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
    },
    skipValidation: isBuilding(),
});
