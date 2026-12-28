import { createHash } from 'node:crypto';

import { AsyncEntry } from '@napi-rs/keyring';

import { ConnectorError } from './connector-error.ts';
import { readPairingKey } from './environment.ts';

const SERVICE = 'nl.minomarkt.print-connector';
const KEY = /^[a-f0-9]{64}$/;

function requireKey(key: string): string {
    if (!KEY.test(key)) {
        throw new ConnectorError('De printersleutel is ongeldig.');
    }
    return key;
}

export class ConnectorCredentials {
    private readonly entry: AsyncEntry;

    public constructor(stationId: string, site: URL) {
        const siteId = createHash('sha256').update(site.href).digest('hex');
        this.entry = new AsyncEntry(SERVICE, `${siteId}:${stationId}`);
    }

    public async load(): Promise<string> {
        const key = readPairingKey() ?? (await this.readStored());
        if (key === null) {
            throw new ConnectorError(
                'Koppel deze connector eerst met print:pair.',
            );
        }
        return requireKey(key);
    }

    public async save(key: string): Promise<void> {
        try {
            await this.entry.setPassword(requireKey(key));
        } catch {
            throw new ConnectorError(
                'De sleutel kon niet in de beveiligde sleutelopslag worden bewaard.',
            );
        }
    }

    private async readStored(): Promise<string | null> {
        try {
            return (await this.entry.getPassword()) ?? null;
        } catch {
            throw new ConnectorError(
                'De beveiligde sleutelopslag is niet beschikbaar. Ontgrendel de gebruikerssessie.',
            );
        }
    }
}
