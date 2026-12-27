import 'server-only';

import * as z from 'zod';

import { environment } from '~/environment';

import { DESIGNS } from '~/features/menu-designs/designs/registry';
import { FileType } from '~/features/menu-designs/format/file-type';
import type { LoadedDesigns } from '~/features/menu-designs/menu/load-designs';
import { indexMenu } from '~/features/menu-designs/menu/menu-index';
import { designPagePath, PageFaultKind, readFault } from './design-page';
import { type FileFault, NOT_MADE, photoFault } from './file-fault';
import type { KnownDesign, MenuFile } from './file-names';
import { fingerprintOf, makeOnce } from './file-store';

const RENDER_WAITS_MS = 25_000;

const RenderRefusal = z.object({ text: z.string() });

type FileAnswer =
    | { readonly content: Uint8Array<ArrayBuffer>; readonly fault: null }
    | { readonly content: null; readonly fault: FileFault };

let latest: Promise<unknown> = Promise.resolve();

class UnmadeFile extends Error {
    public constructor(
        public readonly fault: FileFault,
        text: string,
        public readonly isFinal: boolean,
        options?: ErrorOptions,
    ) {
        super(text, options);
        this.name = 'UnmadeFile';
    }
}

export function knownDesigns({ designs, menu }: LoadedDesigns): KnownDesign[] {
    const index = indexMenu(menu);
    return designs.map(({ address, key, values }) => {
        const { format, screens } = DESIGNS[key];
        return {
            address,
            isPrinted: format.page !== null,
            screens:
                screens?.({ menu: index, values }).map(
                    (screen) => screen.key,
                ) ?? null,
        };
    });
}

async function readRefusal(response: Response): Promise<UnmadeFile> {
    const body: unknown = await response.json().catch(() => null);
    const text = RenderRefusal.safeParse(body).data?.text ?? '';
    const fault = readFault(text);
    return new UnmadeFile(
        fault?.kind === PageFaultKind.Photo ? photoFault(fault.name) : NOT_MADE,
        `The render service answered ${response.status}: ${text}`,
        fault !== null,
    );
}

async function askRender(
    path: 'image' | 'pdf',
    body: Readonly<Record<string, unknown>>,
): Promise<Uint8Array<ArrayBuffer>> {
    try {
        const response = await fetch(new URL(path, environment.RENDER_URL), {
            body: JSON.stringify(body),
            cache: 'no-store',
            headers: {
                'content-type': 'application/json',
                'x-site-key': environment.SITE_KEY,
            },
            method: 'POST',
            signal: AbortSignal.timeout(RENDER_WAITS_MS),
        });
        if (!response.ok) {
            throw await readRefusal(response);
        }
        return new Uint8Array(await response.arrayBuffer());
    } catch (error) {
        throw error instanceof UnmadeFile
            ? error
            : new UnmadeFile(
                  NOT_MADE,
                  'The render service gave no file.',
                  false,
                  { cause: error },
              );
    }
}

async function tryTwice<Made>(make: () => Promise<Made>): Promise<Made> {
    try {
        return await make();
    } catch (error) {
        if (!(error instanceof UnmadeFile) || error.isFinal) {
            throw error;
        }
        console.warn('A menu file is tried once more.', error);
        return make();
    }
}

function afterOthers<Made>(make: () => Promise<Made>): Promise<Made> {
    const made = latest.then(make);
    latest = made.catch(() => undefined);
    return made;
}

export async function makeMenuFile(
    file: MenuFile,
    { designs, menu }: LoadedDesigns,
): Promise<FileAnswer> {
    const design = designs.find(({ address }) => address === file.address);
    if (design === undefined) {
        return { content: null, fault: NOT_MADE };
    }
    const {
        format: { heightPx, page, pictureScale, widthPx },
    } = DESIGNS[design.key];
    const path = designPagePath(file);
    const make = () =>
        file.type === FileType.Pdf && page !== null
            ? askRender('pdf', { paper: page, path })
            : askRender('image', {
                  path,
                  scale: pictureScale,
                  size: { heightPx, widthPx },
              });
    const fingerprint = fingerprintOf({
        design,
        file,
        menu,
        release: process.env.SHOP_COMMIT,
    });
    try {
        return {
            content: await makeOnce(fingerprint, () =>
                afterOthers(() => tryTwice(make)),
            ),
            fault: null,
        };
    } catch (error) {
        if (!(error instanceof UnmadeFile)) {
            throw error;
        }
        console.error('A menu file could not be made.', error);
        return { content: null, fault: error.fault };
    }
}
