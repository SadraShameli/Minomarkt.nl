import type { CollectionBeforeOperationHook } from 'payload';
import * as z from 'zod';

const Percentage = z.coerce.number().min(0).max(100).transform(Math.round);

const Edits = z.object({
    focalPoint: z.object({ x: Percentage, y: Percentage }),
});

export const keepOnlyFocusPoint: CollectionBeforeOperationHook = ({
    args,
    operation,
    req,
}) => {
    const { uploadEdits, ...query } = req.query;
    if (uploadEdits === undefined) {
        return;
    }
    req.query = query;
    const edits = Edits.safeParse(uploadEdits);
    if (!edits.success) {
        return;
    }
    if (req.file !== undefined) {
        req.query = { ...query, uploadEdits: edits.data };
        return;
    }
    if (operation !== 'create' && operation !== 'update') {
        return;
    }
    const { x, y } = edits.data.focalPoint;
    return { ...args, data: { ...args.data, focalX: x, focalY: y } };
};
