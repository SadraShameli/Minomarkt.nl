import path from 'node:path';

import type { CollectionBeforeOperationHook } from 'payload';

const MOMENT_OF_EARLIER = /-\d{13}$/;

export const nameReplacedFile: CollectionBeforeOperationHook = ({
    operation,
    req,
}) => {
    const { file } = req;
    if (operation !== 'update' || file === undefined) {
        return;
    }
    const { ext, name } = path.parse(file.name);
    const ownName = name.replace(MOMENT_OF_EARLIER, '');
    req.file = { ...file, name: `${ownName}-${Date.now()}${ext}` };
};
