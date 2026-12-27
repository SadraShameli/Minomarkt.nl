import path from 'node:path';

import type { PayloadRequest } from 'payload';

import { isShownKind } from '~/content/utilities/photo-kinds';

const MOMENT_OF_EARLIER = /-\d{13}$/;

interface Change {
    readonly operation: string;
    readonly req: Pick<PayloadRequest, 'file'>;
}

export function nameReplacedPhoto({ operation, req }: Change): void {
    const { file } = req;
    if (
        operation !== 'update' ||
        file === undefined ||
        !isShownKind(file.mimetype)
    ) {
        return;
    }
    const { ext, name } = path.parse(file.name);
    const ownName = name.replace(MOMENT_OF_EARLIER, '');
    req.file = { ...file, name: `${ownName}-${Date.now()}${ext}` };
}
