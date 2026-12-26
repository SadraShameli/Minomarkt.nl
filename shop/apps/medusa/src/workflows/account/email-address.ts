export function cleanAddress(email: string | null | undefined): string {
    return email?.trim().toLowerCase() ?? '';
}

export function isConfirmed(
    email: string | null | undefined,
    confirmedEmail: string | null | undefined,
): boolean {
    const cleaned = cleanAddress(email);
    return cleaned !== '' && cleaned === cleanAddress(confirmedEmail);
}
