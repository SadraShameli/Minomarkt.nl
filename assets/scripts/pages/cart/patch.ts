const KEY_ATTRIBUTES = [
    'data-mino-cart-part',
    'data-mino-cart-row',
    'id',
] as const;
const KEPT_ATTRIBUTES = new Set([
    'data-mino-entered',
    'data-mino-skeleton',
    'style',
]);
const KEPT_ELEMENTS = '[data-mino-wishlist-toggle], a[aria-busy="true"]';

function keyOf(node: Node): string | null {
    if (!(node instanceof Element)) {
        return null;
    }
    const name = KEY_ATTRIBUTES.find((attribute) =>
        node.hasAttribute(attribute),
    );

    return name === undefined ? null : `${name}:${node.getAttribute(name)}`;
}

function matches(current: Node, next: Node): boolean {
    return current.nodeName === next.nodeName && keyOf(current) === keyOf(next);
}

function patchAttributes(current: Element, next: Element): void {
    for (const { name } of Array.from(current.attributes)) {
        if (!next.hasAttribute(name) && !KEPT_ATTRIBUTES.has(name)) {
            current.removeAttribute(name);
        }
    }
    for (const { name, value } of Array.from(next.attributes)) {
        if (current.getAttribute(name) !== value) {
            current.setAttribute(name, value);
        }
    }
}

function patchNode(current: Node, next: Node): void {
    if (current.isEqualNode(next)) {
        return;
    }
    if (!(current instanceof Element) || !(next instanceof Element)) {
        current.nodeValue = next.nodeValue;

        return;
    }
    if (current.matches(KEPT_ELEMENTS)) {
        return;
    }
    patchAttributes(current, next);
    patchChildren(current, next);
}

export function patchChildren(parent: Element, next: Element): void {
    let place = parent.firstChild;
    for (const wanted of Array.from(next.childNodes)) {
        let found: ChildNode | null = place;
        while (found && !matches(found, wanted)) {
            found = keyOf(wanted) === null ? null : found.nextSibling;
        }
        if (!found) {
            parent.insertBefore(document.importNode(wanted, true), place);
        } else if (found === place) {
            patchNode(found, wanted);
            place = found.nextSibling;
        } else {
            parent.insertBefore(found, place);
            patchNode(found, wanted);
        }
    }
    while (place) {
        const rest: ChildNode | null = place.nextSibling;
        place.remove();
        place = rest;
    }
}
