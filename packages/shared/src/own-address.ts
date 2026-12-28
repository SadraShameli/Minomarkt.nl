const OWN_ADDRESS = /^(?:\/(?!\/)|#|https?:\/\/|mailto:|tel:)\S*$/i;

export function isOwnAddress(text: string): boolean {
    return OWN_ADDRESS.test(text);
}
