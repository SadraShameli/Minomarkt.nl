import { z } from 'zod';

import { ReleaseProblem } from './dokploy.ts';

const dokploySchema = z.object({
    DOKPLOY_API_KEY: z.string().min(1),
    DOKPLOY_ENVIRONMENT_ID: z.string().min(1),
    DOKPLOY_URL: z.url({ protocol: /^https?$/ }),
});

const githubSchema = z.object({
    GITHUB_ACTOR: z.string().min(1),
    GITHUB_REPOSITORY: z.string().regex(/^[\w.-]+\/[\w.-]+$/),
    GITHUB_TOKEN: z.string().min(1),
});

const serverSchema = z.object({ SHOP_SERVER: z.string().min(1) });

export type GitHubSettings = z.infer<typeof githubSchema>;

function readSettings<T>(schema: z.ZodType<T>): T {
    const result = schema.safeParse(process.env);
    if (!result.success) {
        const names = new Set(
            result.error.issues.map(({ path }) => path.join('.')),
        );
        throw new ReleaseProblem(
            `Missing or wrong settings: ${[...names].join(', ')}`,
        );
    }
    return result.data;
}

export function readDokploySettings() {
    const settings = readSettings(dokploySchema);
    return {
        address: settings.DOKPLOY_URL,
        environmentId: settings.DOKPLOY_ENVIRONMENT_ID,
        key: settings.DOKPLOY_API_KEY,
    };
}

export function readGitHubSettings(): GitHubSettings {
    return readSettings(githubSchema);
}

export function readServer(): string {
    return readSettings(serverSchema).SHOP_SERVER;
}

export function tellProblem(error: unknown): void {
    console.error(
        error instanceof ReleaseProblem
            ? error.message
            : 'Something unexpected went wrong',
    );
    process.exitCode = 1;
}
