export function releaseBytes({ buffer }: ArrayBufferView): void {
    if (
        buffer instanceof ArrayBuffer &&
        typeof buffer.transfer === 'function' &&
        buffer.byteLength > 0
    ) {
        buffer.transfer(0);
    }
}
