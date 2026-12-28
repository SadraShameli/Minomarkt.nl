export function withDots(parts: readonly string[]): string {
    return parts.filter((part) => part !== '').join(' · ');
}
