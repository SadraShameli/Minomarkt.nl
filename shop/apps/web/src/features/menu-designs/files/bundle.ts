import { zipSync } from 'fflate';

export interface ReadyFile {
    readonly file: Blob;
    readonly name: string;
}

const BUNDLE_KIND = 'application/zip';
const DAY_LANGUAGE = 'sv-SE';

export function bundleName(moment: Date): string {
    return `menu-mino-${moment.toLocaleDateString(DAY_LANGUAGE)}.zip`;
}

export async function bundleOf(files: readonly ReadyFile[]): Promise<Blob> {
    const contents = await Promise.all(
        files.map(
            async ({ file, name }) =>
                [name, new Uint8Array(await file.arrayBuffer())] as const,
        ),
    );

    return new Blob([zipSync(Object.fromEntries(contents), { level: 0 })], {
        type: BUNDLE_KIND,
    });
}
