import { createEnv } from '@t3-oss/env-nextjs';
import { PHASE_PRODUCTION_BUILD } from 'next/constants.js';
import { z } from 'zod';

const webAddress = z.url({ protocol: /^https?$/ });

export const environment = createEnv({
    emptyStringAsUndefined: true,
    experimental__runtimeEnv: {},
    server: {
        ALTCHA_SECRET: z.string().min(32),
        MEDUSA_URL: webAddress,
        PAYLOAD_DATABASE_URL: z.url({ protocol: /^postgres(?:ql)?$/ }),
        PAYLOAD_SECRET: z.string().min(32),
        REDIS_URL: z.url({ protocol: /^rediss?$/ }),
        SITE_ADDRESS: webAddress,
        SITE_KEY: z.string().min(32),
    },
    skipValidation: process.env.NEXT_PHASE === PHASE_PRODUCTION_BUILD,
});
