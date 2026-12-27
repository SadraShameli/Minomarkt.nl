export function emailOf({
    email,
}: {
    readonly email?: string | null;
}): string | null {
    return email ?? null;
}
