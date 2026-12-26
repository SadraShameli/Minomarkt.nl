import { ConnectorClient } from '~/print-connector/ConnectorClient';
import { ConnectorConfig } from '~/print-connector/ConnectorConfig';
import { ConnectorCredentials } from '~/print-connector/ConnectorCredentials';
import { ConnectorError } from '~/print-connector/ConnectorError';
import { ConnectorWorker } from '~/print-connector/ConnectorWorker';
import { PrinterFactory } from '~/print-connector/PrinterFactory';
import { PrintJournal } from '~/print-connector/PrintJournal';

async function main(): Promise<void> {
    const config = ConnectorConfig.parse(process.argv.slice(2));
    const credentials = new ConnectorCredentials(config.stationId, config.site);
    const key = await credentials.load();
    const client = new ConnectorClient(config.site, config.stationId, key);
    if (config.pair) {
        await client.heartbeat();
        await credentials.save(key);
        console.info(
            'Printerstation gekoppeld. De sleutel is opgeslagen in de beveiligde sleutelopslag.',
        );
        return;
    }
    const printer = PrinterFactory.create(config, client);
    const journal = new PrintJournal(config.journalPath);
    const abort = new AbortController();
    const stop = (): void => abort.abort();
    process.once('SIGINT', stop);
    process.once('SIGTERM', stop);
    try {
        await new ConnectorWorker(client, printer, journal).run(
            abort.signal,
            config.once,
        );
    } finally {
        journal.close();
        process.removeListener('SIGINT', stop);
        process.removeListener('SIGTERM', stop);
    }
}

void main().catch((error) => {
    console.error(
        error instanceof ConnectorError
            ? error.message
            : 'Connector kon niet starten. Controleer configuratie en lokale installatie.',
    );
    process.exitCode = 1;
});
