import path from 'node:path';

import type { PayloadRequest } from 'payload';

import { isPhotoKind } from '~/content/utilities/photo-kinds';

const MOMENT_OF_EARLIER = /-\d{13}$/;

const STORING: ReadonlySet<string> = new Set(['create', 'update']);

interface Change {
    readonly operation: string;
    readonly req: Pick<PayloadRequest, 'file'>;
}

export function namePhotoOnce({ operation, req }: Change): void {
    const { file } = req;
    if (
        !STORING.has(operation) ||
        file === undefined ||
        !isPhotoKind(file.mimetype)
    ) {
        return;
    }
    const { ext, name } = path.parse(file.name);
    const ownName = name.replace(MOMENT_OF_EARLIER, '');
    req.file = { ...file, name: `${ownName}-${Date.now()}${ext}` };
}
