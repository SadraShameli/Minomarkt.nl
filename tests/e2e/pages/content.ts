import type { APIResponse, Page } from '@playwright/test';
import { z } from 'zod';

import { readSetting } from '../fixtures/settings.ts';
import { expect } from '../fixtures/shop.ts';

const LONGEST_SIGN_IN = 30_000;

type Method = 'DELETE' | 'GET' | 'PATCH' | 'POST';

interface NewFile {
    readonly buffer: Buffer;
    readonly mimeType: string;
    readonly name: string;
}

const Made = z.object({ doc: z.looseObject({ id: z.number() }) });
const Found = z.object({ docs: z.array(z.looseObject({ id: z.number() })) });
const Refused = z.object({
    errors: z.array(
        z.object({
            data: z
                .object({
                    errors: z
                        .array(z.object({ message: z.string() }))
                        .optional(),
                })
                .nullish(),
            message: z.string(),
        }),
    ),
});

export type ContentRecord = z.infer<typeof Made>['doc'];

export function siteAddress(path: string): string {
    return new URL(path, readSetting('SITE_ADDRESS')).href;
}

export function editorAddress(path: string): string {
    return new URL(path, readSetting('CMS_ADDRESS')).href;
}

export async function refusalOf(answer: APIResponse): Promise<string> {
    const { errors } = Refused.parse(await answer.json());
    return errors
        .flatMap(({ data, message }) => [
            message,
            ...(data?.errors?.map((error) => error.message) ?? []),
        ])
        .join(' ');
}

export class ContentAdmin {
    private readonly made: { collection: string; id: number }[] = [];

    public constructor(public readonly page: Page) {}

    public async signIn(): Promise<void> {
        await this.page.goto(editorAddress('/'));
        await this.page.waitForURL(editorAddress('/'), {
            timeout: LONGEST_SIGN_IN,
        });
        await expect(
            this.page.getByRole('heading', { name: 'Collecties' }),
        ).toBeVisible();
    }

    public async open(path: string): Promise<void> {
        await this.page.goto(editorAddress(path), {
            waitUntil: 'networkidle',
        });
    }

    public ask(
        method: Method,
        path: string,
        data?: object,
    ): Promise<APIResponse> {
        return this.page.request.fetch(editorAddress(`/api${path}`), {
            data,
            headers: this.ownOrigin(),
            method,
        });
    }

    public async make(
        collection: string,
        data: object,
    ): Promise<ContentRecord> {
        const isDraft = '_status' in data && data._status === 'draft';
        const answer = await this.ask(
            'POST',
            `/${collection}${isDraft ? '?draft=true' : ''}`,
            data,
        );
        const record = await this.keep(collection, answer);
        if (
            collection === 'pages' &&
            '_status' in data &&
            data._status === 'published'
        ) {
            await this.waitUntilLive(`/${String(record.address)}/`);
        }
        return record;
    }

    public async change(
        collection: string,
        id: number,
        data: object,
    ): Promise<ContentRecord> {
        const answer = await this.ask('PATCH', `/${collection}/${id}`, data);
        expect(answer.status(), await answer.text()).toBe(200);
        return Made.parse(await answer.json()).doc;
    }

    public async find(
        collection: string,
        field: string,
        value: string,
    ): Promise<ContentRecord> {
        const query = new URLSearchParams({
            depth: '0',
            [`where[${field}][equals]`]: value,
        });
        const answer = await this.ask('GET', `/${collection}?${query}`);
        const [record] = Found.parse(await answer.json()).docs;
        if (record === undefined) {
            throw new Error(`No ${collection} has ${value} as ${field}.`);
        }
        return record;
    }

    public sendPhoto(file: NewFile, data: object): Promise<APIResponse> {
        return this.sendFile('POST', '/media', file, data);
    }

    public replacePhoto(id: number, file: NewFile): Promise<APIResponse> {
        return this.sendFile('PATCH', `/media/${id}`, file, {});
    }

    public async addPhoto(file: NewFile): Promise<ContentRecord> {
        return this.keep(
            'media',
            await this.sendPhoto(file, { alternativeText: file.name }),
        );
    }

    public async removeMade(): Promise<void> {
        for (const { collection, id } of this.made.toReversed()) {
            await this.ask('DELETE', `/${collection}/${id}`);
        }
    }

    private async waitUntilLive(path: string): Promise<void> {
        await expect
            .poll(async () =>
                (await this.page.request.get(siteAddress(path))).status(),
            )
            .toBe(200);
    }

    private ownOrigin(): { origin: string } {
        return { origin: new URL(readSetting('SITE_ADDRESS')).origin };
    }

    private sendFile(
        method: Method,
        path: string,
        file: NewFile,
        data: object,
    ): Promise<APIResponse> {
        return this.page.request.fetch(editorAddress(`/api${path}`), {
            headers: this.ownOrigin(),
            method,
            multipart: { _payload: JSON.stringify(data), file },
        });
    }

    private async keep(
        collection: string,
        answer: APIResponse,
    ): Promise<ContentRecord> {
        expect(answer.status(), await answer.text()).toBe(201);
        const { doc } = Made.parse(await answer.json());
        this.made.push({ collection, id: doc.id });
        return doc;
    }
}
