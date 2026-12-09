import type { Plugin } from 'vite';

import { writeFileSync } from 'node:fs';
import path from 'node:path';
import {
    compileStringAsync,
    sassNull,
    SassColor,
    SassMap,
    SassString,
} from 'sass-embedded';

const source = path.resolve('assets/styles/abstracts/_colors.scss');
const filename = 'document-colors.json';

export async function documentColors(): Promise<string> {
    const colors: Record<string, readonly [number, number, number]> = {};
    await compileStringAsync(
        "@use 'colors'; $exported: collect-colors(colors.$mino-colors);",
        {
            loadPaths: [path.dirname(source)],
            functions: {
                'collect-colors($colors)'(args) {
                    const palette = args[0];
                    if (!(palette instanceof SassMap)) {
                        throw new Error('The theme colors must be a Sass map.');
                    }
                    for (const [key, value] of palette.contents) {
                        if (
                            key instanceof SassString &&
                            value instanceof SassColor
                        ) {
                            const rgb = value.toSpace('rgb');
                            colors[key.text] = [
                                Math.round(rgb.channel('red')),
                                Math.round(rgb.channel('green')),
                                Math.round(rgb.channel('blue')),
                            ];
                        }
                    }
                    return sassNull;
                },
            },
        },
    );
    return JSON.stringify(colors) + '\n';
}

export function documentColorAsset(directory: string): Plugin {
    return {
        name: 'mino-document-colors',
        async configureServer(server) {
            writeFileSync(
                path.join(directory, filename),
                await documentColors(),
            );
            server.watcher.add(source);
        },
        async handleHotUpdate({ file }) {
            if (path.resolve(file) === source) {
                writeFileSync(
                    path.join(directory, filename),
                    await documentColors(),
                );
            }
        },
        async generateBundle() {
            this.emitFile({
                type: 'asset',
                fileName: filename,
                source: await documentColors(),
            });
        },
    };
}
