import 'server-only';

import { captureError } from '@minomarkt/observability/logger';
import { readRenderRefusal } from '@minomarkt/shared/shapes/render-refusal';

import { environment } from '~/environment';
import { DESIGNS } from '~/features/menu-designs/designs/registry';
import { FileType } from '~/features/menu-designs/format/screen-format';
import type { LoadedDesigns } from '~/features/menu-designs/menu/load-designs';

import { designPagePath, PageFaultKind, readFault } from './design-page';
import { type FileFault, NOT_MADE } from './file-fault';
import type { MenuFile } from './file-names';

const RENDER_WAITS_MS = 25_000;

type FileAnswer =
    | { readonly content: Uint8Array<ArrayBuffer>; readonly fault: null }
    | { readonly content: null; readonly fault: FileFault };

class UnmadeFile extends Error {
    public constructor(
        public readonly fault: FileFault,
        text: string,
        options?: ErrorOptions,
    ) {
        super(text, options);
        this.name = 'UnmadeFile';
    }
}

async function readRefusal(response: Response): Promise<UnmadeFile> {
    const { message, text } = await readRenderRefusal(response);
    const fault = readFault(text);
    return new UnmadeFile(
        fault?.kind === PageFaultKind.Photo ? { photo: fault.name } : NOT_MADE,
        message,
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
            : new UnmadeFile(NOT_MADE, 'The render service gave no file.', {
                  cause: error,
              });
    }
}

export async function makeMenuFile(
    file: MenuFile,
    { designs }: LoadedDesigns,
): Promise<FileAnswer> {
    const design = designs.find(({ address }) => address === file.address);
    if (design === undefined) {
        return { content: null, fault: NOT_MADE };
    }
    const {
        format: { heightPx, page, pictureScale, widthPx },
    } = DESIGNS[design.key];
    const isDocument = file.type === FileType.Pdf;
    if (isDocument && page === null) {
        return { content: null, fault: NOT_MADE };
    }
    const path = designPagePath(file);
    try {
        return {
            content: isDocument
                ? await askRender('pdf', { paper: page, path })
                : await askRender('image', {
                      path,
                      scale: pictureScale,
                      size: { heightPx, widthPx },
                  }),
            fault: null,
        };
    } catch (error) {
        if (!(error instanceof UnmadeFile)) {
            throw error;
        }
        captureError(error, { tag: 'menu-files' });
        return { content: null, fault: error.fault };
    }
}
