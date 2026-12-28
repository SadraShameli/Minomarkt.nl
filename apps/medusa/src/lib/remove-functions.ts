export function removeFunctions(
    { prototype }: { readonly prototype: object },
    names: readonly string[],
): void {
    for (const name of names) {
        Reflect.deleteProperty(prototype, name);
    }
}
