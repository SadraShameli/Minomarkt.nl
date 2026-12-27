import { homedir } from 'node:os';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import * as z from 'zod/mini';

import { ConnectorError } from '~/print-connector/ConnectorError';
import { PrinterScheme } from '~/printing/protocol';

interface ConnectorOptions {
    site: URL;
    stationId: string;
    printer: URL | null;
    journalPath: string;
    browser: string | undefined;
    pair: boolean;
    once: boolean;
    cut: boolean;
}

export class ConnectorConfig {
    readonly site: URL;
    readonly stationId: string;
    readonly printer: URL | null;
    readonly journalPath: string;
    readonly browser: string | undefined;
    readonly pair: boolean;
    readonly once: boolean;
    readonly cut: boolean;

    private constructor(options: ConnectorOptions) {
        this.site = options.site;
        this.stationId = options.stationId;
        this.printer = options.printer;
        this.journalPath = options.journalPath;
        this.browser = options.browser;
        this.pair = options.pair;
        this.once = options.once;
        this.cut = options.cut;
    }

    static parse(args: string[]): ConnectorConfig {
        const { values } = parseArgs({
            args,
            options: {
                site: { type: 'string' },
                station: { type: 'string' },
                printer: { type: 'string' },
                journal: { type: 'string' },
                browser: { type: 'string' },
                pair: { type: 'boolean', default: false },
                once: { type: 'boolean', default: false },
                cut: { type: 'boolean', default: false },
            },
            strict: true,
        });
        if (
            !values.site ||
            !values.station ||
            !z.uuid().safeParse(values.station).success
        ) {
            throw new ConnectorError(
                'Geef --site https://minomarkt.nl en --station met de gekoppelde stationcode op.',
            );
        }
        const site = new URL(values.site);
        if (
            (site.protocol !== 'https:' && site.hostname !== 'localhost') ||
            site.username ||
            site.password ||
            site.search ||
            site.hash
        ) {
            throw new ConnectorError(
                'Het siteadres moet HTTPS gebruiken, zonder wachtwoord, zoekparameters of fragment.',
            );
        }
        site.pathname = site.pathname.replace(/\/?$/, '/');
        const printer = values.printer ? new URL(values.printer) : null;
        if (!values.pair && !printer)
            throw new ConnectorError(
                'Geef --printer ipp://printer/ipp/print of tcp://printer:9100 op.',
            );
        if (
            printer &&
            (!Object.values(PrinterScheme).some(
                (scheme) => scheme === printer.protocol,
            ) ||
                printer.username ||
                printer.password ||
                printer.search ||
                printer.hash)
        ) {
            throw new ConnectorError(
                'Ondersteunde printeradressen zijn ipp, ipps en tcp zonder ingebouwde inloggegevens.',
            );
        }
        const directory =
            process.platform === 'win32'
                ? join(
                      process.env.LOCALAPPDATA ??
                          join(homedir(), 'AppData', 'Local'),
                      'MinoPrintConnector',
                  )
                : join(
                      homedir(),
                      'Library',
                      'Application Support',
                      'MinoPrintConnector',
                  );
        return new ConnectorConfig({
            site,
            stationId: values.station,
            printer,
            journalPath:
                values.journal ?? join(directory, `${values.station}.sqlite`),
            browser: values.browser,
            pair: values.pair,
            once: values.once,
            cut: values.cut,
        });
    }
}
