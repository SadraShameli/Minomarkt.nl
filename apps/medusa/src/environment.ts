import { readMode, ShopMode } from '@minomarkt/shared/mode';
import { createEnv } from '@t3-oss/env-core';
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

function pretend(service: string) {
    return webAddress
        .refine(() => readMode() === ShopMode.Local, {
            error: `The pretend ${service} works only with SHOP_MODE=local`,
        })
        .optional();
}

const SETTINGS = {
    BREVO_API_ROOT: pretend('Brevo'),
    COOKIE_SECRET: key,
    DASHBOARD: z.enum(Dashboard).default(Dashboard.On),
    DASHBOARD_ADDRESS: webAddress,
    EMAIL_FROM: z.email().optional(),
    GOOGLE_API_ROOT: pretend('Google'),
    JWT_SECRET: key,
    MEDUSA_DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
    MEDUSA_PUBLISHABLE_KEY: z
        .string()
        .regex(/^pk_\w{32,}$/)
        .optional(),
    MESSAGES_FOLDER: z.string().startsWith('/').optional(),
    MFA_ENCRYPTION_KEY: key,
    MOLLIE_API_ENDPOINT: pretend('Mollie'),
    PERSON_KEY: key,
    PROFILES_URL: webAddress.optional(),
    REDIS_URL: z.url({ protocol: /^rediss?$/ }),
    RENDER_URL: webAddress,
    SENTRY_DSN: z.string().optional(),
    SETTINGS_KEY: key,
    SHOP_MODE: z.enum(ShopMode).optional(),
    SITE_ADDRESS: webAddress,
    SITE_KEY: key,
    SITE_URL: webAddress,
    TELEGRAM_API_ROOT: pretend('Telegram'),
    TELEMETRY_URL: webAddress.optional(),
    WORKER_MODE: z.enum(WorkerMode),
};

export function readRelease(): string | null {
    const { SENTRY_RELEASE: release = '' } = process.env;
    return release === '' ? null : release;
}

export function readEnvironment(
    source: Readonly<Record<string, string | undefined>> = process.env,
) {
    return createEnv({
        emptyStringAsUndefined: true,
        isServer: true,
        onValidationError: (issues) => {
            const faults = issues.map(({ message, path = [] }) => {
                const names = path.map((part) =>
                    String(typeof part === 'object' ? part.key : part),
                );
                return `${names.join('.')}: ${message}`;
            });
            throw new Error(
                `Settings are missing or wrong:\n${faults.join('\n')}`,
            );
        },
        runtimeEnv: { ...source },
        server: SETTINGS,
    });
}
