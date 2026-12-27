export const PER_PAGE = 20;

export const FIRST_PAGE = { offset: null } as const;

export function askedOf(question: URLSearchParams): URLSearchParams {
    const { offset, q, ...filters } = Object.fromEntries(question);
    const skipped = Math.max(0, Math.trunc(Number(offset)) || 0);
    return new URLSearchParams({
        ...filters,
        page: String(Math.floor(skipped / PER_PAGE) + 1),
        ...(q ? { words: q } : {}),
    });
}
