type WithoutEmpty<Node extends { readonly '@type': string }> = Pick<
    Node,
    '@type'
> & {
    [Key in Exclude<keyof Node, '@type'>]?: Exclude<Node[Key], null>;
};

function isEmpty(value: unknown): boolean {
    return (
        value === null ||
        value === undefined ||
        value === '' ||
        (Array.isArray(value) && value.length === 0)
    );
}

export function withoutEmpty<const Node extends { readonly '@type': string }>(
    node: Node,
): WithoutEmpty<Node> {
    return Object.fromEntries(
        Object.entries(node).filter(([, value]) => !isEmpty(value)),
    ) as WithoutEmpty<Node>;
}
