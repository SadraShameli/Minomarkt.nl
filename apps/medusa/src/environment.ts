import { readMode, ShopMode } from '@minomarkt/shared/mode';
import { z } from 'zod';

export const WorkerMode = {
    Server: 'server',
    Worker: 'worker',
} as const;

export type WorkerMode = (typeof WorkerMode)[keyof typeof WorkerMode];

export const Dashboard = {
    On: 'on',
    Off: 'off',
} as const;

export type Dashboard = (typeof Dashboard)[keyof typeof Dashboard];

const webAddress = z.url({ protocol: /^https?$/ });
const key = z.string().min(32);

const environmentSchema = z.object({
    WORKER_MODE: z.enum(WorkerMode),
    DASHBOARD: z.enum(Dashboard).default(Dashboard.On),
    MEDUSA_DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
    REDIS_URL: z.url({ protocol: /^rediss?$/ }),
    SITE_ADDRESS: webAddress,
    DASHBOARD_ADDRESS: webAddress,
    SITE_URL: webAddress,
    RENDER_URL: webAddress,
    SITE_KEY: key,
    SETTINGS_KEY: key,
    PERSON_KEY: key,
    JWT_SECRET: key,
    COOKIE_SECRET: key,
    MFA_ENCRYPTION_KEY: key,
    ALTCHA_SECRET: key,
    MOLLIE_API_ENDPOINT: webAddress
        .refine(() => readMode() === ShopMode.Local, {
            error: 'The pretend Mollie works only with SHOP_MODE=local',
        })
        .optional(),
    TELEGRAM_API_ROOT: webAddress
        .refine(() => readMode() === ShopMode.Local, {
            error: 'The pretend Telegram works only with SHOP_MODE=local',
        })
        .optional(),
    BREVO_API_ROOT: webAddress
        .refine(() => readMode() === ShopMode.Local, {
            error: 'The pretend Brevo works only with SHOP_MODE=local',
        })
        .optional(),
    GOOGLE_API_ROOT: webAddress
        .refine(() => readMode() === ShopMode.Local, {
            error: 'The pretend Google works only with SHOP_MODE=local',
        })
        .optional(),
    SENTRY_DSN: z.string().optional(),
    SENTRY_ORGANIZATION: z.string().optional(),
    SENTRY_READ_KEY: z.string().optional(),
    MEASUREMENTS_FOLDER: z.string().startsWith('/').optional(),
});

export type Environment = z.infer<typeof environmentSchema>;

export function readCommit(): string | null {
    const { SHOP_COMMIT: commit = '' } = process.env;
    return commit === '' ? null : commit;
}

export function readEnvironment(
    source: Readonly<Record<string, string | undefined>> = process.env,
): Environment {
    const filled = Object.fromEntries(
        Object.entries(source).filter(([, value]) => value !== ''),
    );
    const result = environmentSchema.safeParse(filled);
    if (!result.success) {
        throw new Error(
            `Settings are missing or wrong:\n${z.prettifyError(result.error)}`,
        );
    }
    return result.data;
}
