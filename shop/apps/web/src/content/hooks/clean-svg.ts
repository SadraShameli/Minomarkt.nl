import type { CollectionBeforeOperationHook } from 'payload';
import { optimize } from 'svgo';

import { refusedFile } from './refuse-file';

const SVG_NAME = /\.svg$/i;

const UNREADABLE_DRAWING =
    'Deze SVG kan niet worden gelezen. Sla de tekening opnieuw op als SVG en probeer het nog eens.';

export function isNamedSvg(name: string): boolean {
    return SVG_NAME.test(name);
}

export const cleanSvg: CollectionBeforeOperationHook = ({ req }) => {
    const { file } = req;
    if (file === undefined || !isNamedSvg(file.name)) {
        return;
    }
    try {
        const { data } = optimize(file.data.toString('utf8'), {
            plugins: ['removeScripts'],
        });
        const cleaned = Buffer.from(data);
        req.file = { ...file, data: cleaned, size: cleaned.length };
    } catch (error) {
        req.payload.logger.info({ err: error, msg: 'An SVG was refused' });
        throw refusedFile(req, UNREADABLE_DRAWING);
    }
};
