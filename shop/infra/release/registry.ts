import { z } from 'zod';

import { packageOf, ShopImage } from './applications.ts';
import { ReleaseProblem } from './dokploy.ts';
import type { GitHubSettings } from './settings.ts';

const ANSWER_MILLISECONDS = 30_000;
const NEEDED_IMAGES = [ShopImage.Shop, ShopImage.Render] as const;
const SHOP_FOLDER = 'shop';
const HOLDS_THE_NEWEST: readonly string[] = ['ahead', 'identical'];
const IMAGE_TYPES = [
    'application/vnd.oci.image.index.v1+json',
    'application/vnd.oci.image.manifest.v1+json',
    'application/vnd.docker.distribution.manifest.v2+json',
].join(', ');

const tokenSchema = z.object({ token: z.string().min(1) });
const newestSchema = z.tuple([z.object({ sha: z.string().min(1) })]);
const compareSchema = z.object({ status: z.string() });

async function ask(
    who: string,
    address: string,
    request: RequestInit,
): Promise<Response> {
    try {
        return await fetch(address, {
            ...request,
            signal: AbortSignal.timeout(ANSWER_MILLISECONDS),
        });
    } catch {
        throw new ReleaseProblem(`${who} does not answer`);
    }
}

async function read<T>(
    who: string,
    response: Response,
    schema: z.ZodType<T>,
): Promise<T> {
    const body: unknown = response.ok ? await response.json() : null;
    const result = schema.safeParse(body);
    if (!result.success) {
        throw new ReleaseProblem(`${who} gave no clear answer`);
    }
    return result.data;
}

export async function hasImages(
    commit: string,
    settings: GitHubSettings,
): Promise<boolean> {
    const who = 'The registry';
    const person = btoa(`${settings.GITHUB_ACTOR}:${settings.GITHUB_TOKEN}`);
    for (const image of NEEDED_IMAGES) {
        const name = packageOf(image);
        const { token } = await read(
            who,
            await ask(
                who,
                `https://ghcr.io/token?service=ghcr.io&scope=repository:${name}:pull`,
                { headers: { authorization: `Basic ${person}` } },
            ),
            tokenSchema,
        );
        const { status } = await ask(
            who,
            `https://ghcr.io/v2/${name}/manifests/${commit}`,
            {
                headers: {
                    accept: IMAGE_TYPES,
                    authorization: `Bearer ${token}`,
                },
                method: 'HEAD',
            },
        );
        if (status === 404) {
            return false;
        }
        if (status !== 200) {
            throw new ReleaseProblem(`${who} gave no clear answer`);
        }
    }
    return true;
}

async function askGitHub<T>(
    path: string,
    schema: z.ZodType<T>,
    { GITHUB_REPOSITORY, GITHUB_TOKEN }: GitHubSettings,
): Promise<T> {
    const who = 'GitHub';
    const answer = await ask(
        who,
        `https://api.github.com/repos/${GITHUB_REPOSITORY}/${path}`,
        {
            headers: {
                accept: 'application/vnd.github+json',
                authorization: `Bearer ${GITHUB_TOKEN}`,
            },
        },
    );
    return read(who, answer, schema);
}

export async function isReplaced(
    commit: string,
    branch: string,
    settings: GitHubSettings,
): Promise<boolean> {
    const words = new URLSearchParams({
        path: SHOP_FOLDER,
        per_page: '1',
        sha: branch,
    });
    const [newest] = await askGitHub(
        `commits?${words}`,
        newestSchema,
        settings,
    );
    const { status } = await askGitHub(
        `compare/${newest.sha}...${commit}`,
        compareSchema,
        settings,
    );
    return !HOLDS_THE_NEWEST.includes(status);
}
