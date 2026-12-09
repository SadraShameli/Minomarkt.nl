export class Crc32 {
    private static readonly seed = 0xffffffff;

    private static readonly polynomial = 0xedb88320;

    private static readonly byteMask = 0xff;

    private static readonly table = Uint32Array.from(
        { length: 256 },
        (_, index) => {
            let value = index;
            for (let bit = 0; bit < 8; bit++) {
                value =
                    value & 1 ? Crc32.polynomial ^ (value >>> 1) : value >>> 1;
            }

            return value >>> 0;
        },
    );

    static of(...parts: readonly Uint8Array[]): number {
        let value = Crc32.seed;
        for (const part of parts) {
            for (const byte of part) {
                const entry = Crc32.table[(value ^ byte) & Crc32.byteMask] ?? 0;
                value = entry ^ (value >>> 8);
            }
        }

        return (value ^ Crc32.seed) >>> 0;
    }
}
