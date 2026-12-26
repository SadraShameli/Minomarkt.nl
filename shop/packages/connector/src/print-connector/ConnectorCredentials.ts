import { AsyncEntry } from '@napi-rs/keyring';
import { createHash } from 'node:crypto';

import { ConnectorError } from '~/print-connector/ConnectorError';

export class ConnectorCredentials {
    private static readonly SERVICE = 'nl.minomarkt.print-connector';
    private readonly entry: AsyncEntry;

    constructor(stationId: string, site: URL) {
        const siteId = createHash('sha256').update(site.href).digest('hex');
        this.entry = new AsyncEntry(
            ConnectorCredentials.SERVICE,
            `${siteId}:${stationId}`,
        );
    }

    async load(): Promise<string> {
        const environmentKey = process.env.MINO_PRINT_KEY;
        if (environmentKey) return this.validate(environmentKey);
        try {
            const key = await this.entry.getPassword();
            if (key) return this.validate(key);
        } catch {
            throw new ConnectorError(
                'De beveiligde sleutelopslag is niet beschikbaar. Ontgrendel de gebruikerssessie.',
            );
        }
        throw new ConnectorError('Koppel deze connector eerst met print:pair.');
    }

    async save(key: string): Promise<void> {
        try {
            await this.entry.setPassword(this.validate(key));
        } catch {
            throw new ConnectorError(
                'De sleutel kon niet in de beveiligde sleutelopslag worden bewaard.',
            );
        }
    }

    private validate(key: string): string {
        if (!/^[a-f0-9]{64}$/.test(key))
            throw new ConnectorError('De printersleutel is ongeldig.');
        return key;
    }
}
