export function errorNumber(error: unknown): string | null {
    return error instanceof Error && 'digest' in error
        ? String(error.digest)
        : null;
}
