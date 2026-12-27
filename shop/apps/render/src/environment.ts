import { z } from 'zod';

const environmentSchema = z.object({
    CHROMIUM_PATH: z.string().default(''),
    RENDER_PORT: z.coerce.number().int().min(1).max(65_535),
    SHOP_COMMIT: z.string().default(''),
    SITE_KEY: z.string().min(32),
    SITE_URL: z.url({ protocol: /^https?$/ }),
});

export interface RenderEnvironment {
    chromiumPath: string | null;
    commit: string | null;
    port: number;
    siteKey: string;
    siteUrl: URL;
}

export function readEnvironment(
    values: Record<string, string | undefined> = process.env,
): RenderEnvironment {
    const result = environmentSchema.safeParse(values);
    if (!result.success) {
        const names = new Set(
            result.error.issues.map((issue) => issue.path.join('.')),
        );
        throw new Error(`Missing or wrong settings: ${[...names].join(', ')}`);
    }
    return {
        chromiumPath: result.data.CHROMIUM_PATH || null,
        commit: result.data.SHOP_COMMIT || null,
        port: result.data.RENDER_PORT,
        siteKey: result.data.SITE_KEY,
        siteUrl: new URL(result.data.SITE_URL),
    };
}

export function readBrowserVariables(): Record<string, string | undefined> {
    const { HOME, PATH, TMPDIR } = process.env;
    return { HOME, PATH, TMPDIR };
}
