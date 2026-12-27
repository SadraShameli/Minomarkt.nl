import { homedir } from 'node:os';
import path from 'node:path';
import { parseArgs } from 'node:util';

import * as z from 'zod';

import { ConnectorError } from './connector-error.ts';
import { readWindowsFolders } from './environment.ts';

export const PrinterScheme = {
    EscPos: 'tcp:',
    Ipp: 'ipp:',
    SecureIpp: 'ipps:',
} as const;

const SCHEMES: ReadonlySet<string> = new Set(Object.values(PrinterScheme));
const FOLDER = 'MinoPrintConnector';

export interface ConnectorConfig {
    readonly browser: string | null;
    readonly cut: boolean;
    readonly journalPath: string;
    readonly once: boolean;
    readonly pair: boolean;
    readonly printer: URL | null;
    readonly site: URL;
    readonly stationId: string;
}

function hasExtras({ hash, password, search, username }: URL): boolean {
    return [hash, password, search, username].some((part) => part !== '');
}

function readSite(text: string): URL {
    const site = new URL(text);
    const isSafe = site.protocol === 'https:' || site.hostname === 'localhost';
    if (!isSafe || hasExtras(site)) {
        throw new ConnectorError(
            'Het siteadres moet HTTPS gebruiken, zonder wachtwoord, zoekparameters of fragment.',
        );
    }
    site.pathname = site.pathname.replace(/\/?$/, '/');
    return site;
}

function readPrinter(text: string): URL {
    const printer = new URL(text);
    if (!SCHEMES.has(printer.protocol) || hasExtras(printer)) {
        throw new ConnectorError(
            'Ondersteunde printeradressen zijn ipp, ipps en tcp zonder ingebouwde inloggegevens.',
        );
    }
    return printer;
}

function journalFolder(): string {
    const home = homedir();
    return process.platform === 'win32'
        ? path.join(
              readWindowsFolders(home).stored ??
                  path.join(home, 'AppData', 'Local'),
              FOLDER,
          )
        : path.join(home, 'Library', 'Application Support', FOLDER);
}

export function readConfig(args: string[]): ConnectorConfig {
    const { values } = parseArgs({
        args,
        options: {
            browser: { type: 'string' },
            cut: { default: false, type: 'boolean' },
            journal: { type: 'string' },
            once: { default: false, type: 'boolean' },
            pair: { default: false, type: 'boolean' },
            printer: { type: 'string' },
            site: { type: 'string' },
            station: { type: 'string' },
        },
        strict: true,
    });
    const { browser, cut, journal, once, pair, printer } = values;
    const station = z.uuid().safeParse(values.station);
    if (!values.site || !station.success) {
        throw new ConnectorError(
            'Geef --site https://minomarkt.nl en --station met de gekoppelde stationcode op.',
        );
    }
    const site = readSite(values.site);
    if (!pair && !printer) {
        throw new ConnectorError(
            'Geef --printer ipp://printer/ipp/print of tcp://printer:9100 op.',
        );
    }
    return {
        browser: browser ?? null,
        cut,
        journalPath:
            journal ?? path.join(journalFolder(), `${station.data}.sqlite`),
        once,
        pair,
        printer: printer ? readPrinter(printer) : null,
        site,
        stationId: station.data,
    };
}
