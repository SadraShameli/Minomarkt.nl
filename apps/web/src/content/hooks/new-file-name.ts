import path from 'node:path';

import type { CollectionBeforeOperationHook } from 'payload';

import { isShownKind } from '~/content/utilities/photo-kinds';

const MOMENT_OF_EARLIER = /-\d{13}$/;

export const nameReplacedPhoto: CollectionBeforeOperationHook = ({
    operation,
    req,
}) => {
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
};
