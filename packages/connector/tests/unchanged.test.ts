import { createHash } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';

import { describe, expect, it } from 'vitest';

const CONNECTOR = new URL('../src/print-connector/', import.meta.url);
const PRINTING = new URL('../../print/src/printing/', import.meta.url);

const SAVED = {
    connector: {
        'ConnectorClient.ts':
            '42954f54e987bb7e6d4e6f4b1d7f8e7d54b927ff5246a2d6c4addc7b0c5599ff',
        'ConnectorConfig.ts':
            '6f40ef88373058117960ec48df83f7792b46c91457340f3d34b0039f41aa6fe6',
        'ConnectorCredentials.ts':
            '6ec5fad5238da251641edd477f4a23f9430c129940ccdba21a13d7dc6f95ff0d',
        'ConnectorError.ts':
            'a98081812bd04f4037540ea4b9d8780eb4ce3447f974568bffe0dc08abcc5dd4',
        'ConnectorWorker.ts':
            'b464b804749cb796e8d91cac3dda63aafdc986ca69f4eef3e6ca487a450fe501',
        'EscPosPrinter.ts':
            'a0e0d096c74852f07d074564b828c3e1b3bd658c8cf1cd5a1d8308cac76061fe',
        'IppClient.ts':
            'd60fc33723a2521160fb2c050d292fd145883555033f581a110af64b7bdd8f33',
        'IppPrinter.ts':
            '739c8aa039fe52d6652caf425b015e373efbb9e982c281665a801f9996311893',
        'PrintJournal.ts':
            '29fc4ab520f0beba90768921258fb673787b61e4832e3cce3683fbc9e54a1add',
        'PrinterAdapter.ts':
            'ff1334c128e90fc833caf90bc7c2d7e7cb7e8fc6bd8c9057aad60941bd85b1d5',
        'PrinterFactory.ts':
            'f26ad6c92e3fadb461858b7e5ae39164aabf07e752d91022a3bbd439aa2bece3',
        'ReceiptPdf.ts':
            '271ce18ccb9b1bff5af531f609e49dec54b37c87ff2e1307372c45208c5c6b45',
        'main.ts':
            '5d70f6886852baa81c9de84fde93d9c6aa0669ee13afbc4c37d9c511ac4860cb',
    },
    printing: {
        'PaperFormat.ts':
            'c3d68d3d3c9268a91fff8d53d49935c044671356f579a78df6d9019a45f87414',
        'ReceiptError.ts':
            '7bf690031944b6fd6156e683e3676fc318b25bda2ebe2c959f952ccef6c3ec55',
        'contracts.ts':
            '616234d8f868f61354f0605125626217f33fa9d451bda3cca62dde7ef11651f1',
        'protocol.ts':
            'ebfe16759087cab29babd7251ecee3f9cd888d195e1b88845a85ec30b83cd774',
    },
} as const;

async function hashesIn(folder: URL): Promise<Record<string, string>> {
    const names = await readdir(folder);
    const hashes = await Promise.all(
        names.toSorted().map(async (name) => {
            const file = await readFile(new URL(name, folder));
            const hash = createHash('sha256').update(file).digest('hex');
            return [name, hash] as const;
        }),
    );
    return Object.fromEntries(hashes);
}

describe('the moved connector', () => {
    it('is the program that runs in the shop, to the letter', async () => {
        expect(await hashesIn(CONNECTOR)).toEqual(SAVED.connector);
    });

    it('speaks the same protocol, to the letter', async () => {
        expect(await hashesIn(PRINTING)).toEqual(SAVED.printing);
    });
});
