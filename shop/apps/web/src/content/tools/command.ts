import { getPayload, type Payload } from 'payload';
import * as z from 'zod';

import { refreshSite } from '~/content/hooks/refresh';
import config from '~/payload.config';
import { CacheName } from '~/server/cache-names';

import { placeLegalTexts } from './legal-texts';
import { countPhotos, makeCopies } from './photos';
import { upgradeTables } from './upgrade-tables';

const TEST = 'test';
const Seconds = z
    .string()
    .regex(/^seconds=[1-9]\d*$/)
    .transform((word) => Number(word.slice('seconds='.length)));

const USAGE = [
    'content:upgrade [test]',
    'content:legal [test]',
    'content:photos count',
    'content:photos make [seconds=60]',
];

type Work = (payload: Payload) => Promise<readonly string[]>;

function readWork([tool, ...words]: readonly string[]): Work | null {
    const [first, ...more] = words;
    const isTest = first === TEST;
    if (tool === 'photos' && first === 'count' && more.length === 0) {
        return countPhotos;
    }
    if (tool === 'photos' && first === 'make' && more.length <= 1) {
        const seconds = Seconds.optional().safeParse(more[0]);
        return seconds.success
            ? (payload) =>
                  makeCopies(payload, { seconds: seconds.data ?? null })
            : null;
    }
    if (words.length > 1 || (first !== undefined && !isTest)) {
        return null;
    }
    if (tool === 'legal') {
        return async (payload) => {
            const lines = await placeLegalTexts(payload, { isTest });
            if (!isTest) {
                await refreshSite([CacheName.Content]);
            }
            return lines;
        };
    }
    if (tool === 'upgrade') {
        return async (payload) => {
            if (!isTest) {
                return upgradeTables(payload);
            }
            await payload.db.migrateStatus();
            return [];
        };
    }
    return null;
}

const work = readWork(process.argv.slice(2));
if (work === null) {
    console.error(['Zo gebruik je dit:', ...USAGE].join('\n  '));
    process.exit(1);
}
const payload = await getPayload({ config });
try {
    const lines = await work(payload);
    console.log(lines.join('\n'));
} finally {
    await payload.destroy();
}
