import { parseArgs } from 'node:util';

import { z } from 'zod';

import { Place, Program, RELEASED_PROGRAMS } from './applications.ts';
import { Dokploy, ReleaseProblem } from './dokploy.ts';
import { hasImages } from './registry.ts';
import { messageOf, RunningShop } from './running-shop.ts';
import {
    readDokploySettings,
    readGitHubSettings,
    tellProblem,
} from './settings.ts';

export async function goBack(shop: RunningShop, commit: string): Promise<void> {
    const problems: string[] = [];
    const attempt = async (
        what: string,
        work: () => Promise<void>,
    ): Promise<boolean> => {
        try {
            await work();
            return true;
        } catch (error) {
            problems.push(`${what}: ${messageOf(error)}`);
            return false;
        }
    };
    for (const program of RELEASED_PROGRAMS) {
        await attempt(program, () => shop.deploy(program, commit));
    }
    if (await attempt('step', () => shop.startStep(commit))) {
        for (const program of RELEASED_PROGRAMS) {
            await attempt(`state of ${program}`, () => shop.ask(program));
        }
    }
    await attempt('stopping step', () => shop.stop(Program.Step));
    if (problems.length > 0) {
        throw new ReleaseProblem(
            `Going back is not finished, look at once. ${problems.join('. ')}`,
        );
    }
}

interface WayBack {
    readonly hasImages: (commit: string) => Promise<boolean>;
    readonly shop: RunningShop;
}

export async function goBackByHand({
    hasImages: exists,
    shop,
}: WayBack): Promise<string> {
    const { good } = shop;
    const wasCutOff = good !== null && !shop.runs(good.now);
    const commit = wasCutOff ? good.now : good?.before;
    if (!commit) {
        throw new ReleaseProblem('No earlier good commit is written down');
    }
    if (await shop.isDeploying()) {
        throw new ReleaseProblem('A release is still running');
    }
    if (!(await exists(commit))) {
        throw new ReleaseProblem('The image of the earlier commit is gone');
    }
    await goBack(shop, commit);
    if (!wasCutOff) {
        await shop.writeGood({ before: null, now: commit });
    }
    return commit;
}

if (import.meta.main) {
    try {
        const { values } = parseArgs({
            options: { place: { type: 'string' } },
        });
        const place = z.enum(Place).safeParse(values.place);
        if (!place.success) {
            throw new ReleaseProblem('Use: go-back.ts --place=<live or test>');
        }
        const { address, environmentId, key } = readDokploySettings();
        const github = readGitHubSettings();
        const commit = await goBackByHand({
            hasImages: (wanted) => hasImages(wanted, github),
            shop: await RunningShop.open(
                new Dokploy({ address, key }),
                environmentId,
                place.data,
            ),
        });
        console.log(`The shop runs ${commit} again`);
    } catch (error) {
        tellProblem(error);
    }
}
