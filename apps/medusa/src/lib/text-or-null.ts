export function textOrNull(text: string | null | undefined): string | null {
    return text === undefined || text === '' ? null : text;
}
