import { ConnectorClient } from './connector-client.ts';
import { readConfig } from './connector-config.ts';
import { ConnectorCredentials } from './connector-credentials.ts';
import { ConnectorError } from './connector-error.ts';
import { ConnectorWorker } from './connector-worker.ts';
import { makePrinter } from './make-printer.ts';
import { PrintJournal } from './print-journal.ts';

async function main(): Promise<void> {
    const config = readConfig(process.argv.slice(2));
    const { journalPath, once, pair, printer, site, stationId } = config;
    const credentials = new ConnectorCredentials(stationId, site);
    const key = await credentials.load();
    const client = new ConnectorClient(site, stationId, key);
    if (pair || printer === null) {
        await client.heartbeat('');
        await credentials.save(key);
        console.info(
            'Printerstation gekoppeld. De sleutel is opgeslagen in de beveiligde sleutelopslag.',
        );
        return;
    }
    const journal = new PrintJournal(journalPath);
    const stop = new AbortController();
    for (const signal of ['SIGINT', 'SIGTERM']) {
        process.once(signal, () => {
            stop.abort();
        });
    }
    try {
        await new ConnectorWorker(
            client,
            makePrinter(printer, config, client),
            journal,
        ).run(stop.signal, once);
    } finally {
        journal.close();
    }
}

try {
    await main();
} catch (error) {
    console.error(
        error instanceof ConnectorError
            ? error.message
            : 'Connector kon niet starten. Controleer configuratie en lokale installatie.',
    );
    process.exitCode = 1;
}
