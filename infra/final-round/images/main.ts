import { $ } from 'bun';

import { readCommit } from '../commit.ts';
import { SHOP_FOLDER } from '../missing.ts';
import { BUILD_GB } from '../parts.ts';

const BUILDER = 'minomarkt-round';
const IMAGES = ['shop', 'render'] as const;

const commit = await readCommit();
const memory = `${BUILD_GB}g`;

async function isThere(image: string): Promise<boolean> {
    const { exitCode } = await $`docker image inspect ${image}`
        .nothrow()
        .quiet();
    return exitCode === 0;
}

async function removeOlder(name: string): Promise<void> {
    const tags = await $`docker image ls ${name} --format ${'{{.Tag}}'}`
        .quiet()
        .text();
    for (const tag of tags.split('\n')) {
        if (/^[\da-f]{40}$/.test(tag) && tag !== commit) {
            await $`docker image rm ${`${name}:${tag}`}`.nothrow().quiet();
        }
    }
}

const { exitCode } = await $`docker buildx inspect ${BUILDER}`
    .nothrow()
    .quiet();
if (exitCode !== 0) {
    await $`docker buildx create --name ${BUILDER} --driver docker-container --driver-opt memory=${memory} --driver-opt memory-swap=${memory}`;
}
try {
    for (const program of IMAGES) {
        const name = `minomarkt-${program}`;
        const image = `${name}:${commit}`;
        await removeOlder(name);
        if (await isThere(image)) {
            console.log(`${image} is er al.`);
            continue;
        }
        await $`docker buildx build --builder ${BUILDER} --load --provenance=false --progress=plain --build-arg SHOP_COMMIT=${commit} --file infra/docker/${program}.Dockerfile --tag ${image} .`.cwd(
            SHOP_FOLDER,
        );
    }
} finally {
    await $`docker buildx stop ${BUILDER}`.nothrow().quiet();
}
