import type {
    CollectionBeforeChangeHook,
    CollectionBeforeOperationHook,
} from 'payload';
import * as z from 'zod';

const FOCUS_POINT = 'focusPoint';

const Percentage = z.coerce.number().min(0).max(100).transform(Math.round);

const FocusPoint = z.object({ x: Percentage, y: Percentage });

const Edits = z.object({ focalPoint: FocusPoint });

export const keepOnlyFocusPoint: CollectionBeforeOperationHook = ({
    context,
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
    if (req.file === undefined) {
        context[FOCUS_POINT] = edits.data.focalPoint;
    } else {
        req.query = { ...query, uploadEdits: edits.data };
    }
};

export const storeFocusPoint: CollectionBeforeChangeHook = ({
    context,
    data,
}) => {
    const point = FocusPoint.safeParse(context[FOCUS_POINT]);
    return point.success
        ? { ...data, focalX: point.data.x, focalY: point.data.y }
        : data;
};
