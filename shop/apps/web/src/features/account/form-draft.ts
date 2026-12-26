import * as z from 'zod';

const DRAFT = 'mino-form-draft';
const KEPT_MS = 60 * 60 * 1000;

const Draft = z.object({
    form: z.string(),
    owner: z.string(),
    savedAt: z.number(),
    values: z.unknown(),
});

function readStored(): unknown {
    try {
        return JSON.parse(window.sessionStorage.getItem(DRAFT) ?? 'null');
    } catch {
        return null;
    }
}

export function keepDraft(form: string, owner: string, values: object): void {
    try {
        window.sessionStorage.setItem(
            DRAFT,
            JSON.stringify({ form, owner, savedAt: Date.now(), values }),
        );
    } catch (error) {
        reportError(error);
    }
}

export function takeDraft<Shape extends z.ZodType>(
    form: string,
    owner: string,
    shape: Shape,
): z.output<Shape> | null {
    const draft = Draft.safeParse(readStored());
    if (!draft.success || draft.data.form !== form) {
        return null;
    }
    window.sessionStorage.removeItem(DRAFT);
    const { owner: writer, savedAt, values } = draft.data;
    const typed = shape.safeParse(values);
    return writer === owner &&
        Date.now() - savedAt < KEPT_MS &&
        typed.success
        ? typed.data
        : null;
}
