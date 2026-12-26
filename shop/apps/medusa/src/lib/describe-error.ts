export function describeError(error: unknown): string {
    if (!(error instanceof Error)) {
        return 'Unknown error';
    }
    const status = 'status' in error ? error.status : undefined;
    return typeof status === 'number'
        ? `${error.name} ${status}`
        : error.name;
}
