import { chmod, copyFile, mkdir, rm } from 'node:fs/promises';
import { join, resolve } from 'node:path';

import { $ } from 'bun';

const hookText = `#!/bin/sh
exec "$(git rev-parse --git-common-dir)/secret-search/pre-push" "$@"
`;

const git = $.cwd(import.meta.dir);

if (Bun.which('gitleaks') === null) {
    throw new Error(
        'gitleaks is missing. Install it with "brew install gitleaks".',
    );
}

const otherHooksFolder = (
    await git`git config --get core.hooksPath`.nothrow().text()
).trim();
if (otherHooksFolder !== '') {
    throw new Error(
        `Git reads its hooks from ${otherHooksFolder}. Nothing was installed.`,
    );
}

const sharedFolder = resolve(
    import.meta.dir,
    (await git`git rev-parse --git-common-dir`.text()).trim(),
);
const searchFolder = join(sharedFolder, 'secret-search');
const hookPath = join(sharedFolder, 'hooks', 'pre-push');

const currentHook = Bun.file(hookPath);
if ((await currentHook.exists()) && (await currentHook.text()) !== hookText) {
    throw new Error(`${hookPath} is another hook. Nothing was installed.`);
}

await mkdir(searchFolder, { recursive: true });
await mkdir(join(sharedFolder, 'hooks'), { recursive: true });
await copyFile(
    join(import.meta.dir, 'gitleaks.toml'),
    join(searchFolder, 'gitleaks.toml'),
);
await copyFile(
    join(import.meta.dir, 'pre-push'),
    join(searchFolder, 'pre-push'),
);
await chmod(join(searchFolder, 'pre-push'), 0o755);

const wordsPath = join(searchFolder, 'private-words');
const words = process.env.SHOP_PRIVATE_WORDS;
if (words !== undefined && words.trim() !== '') {
    await rm(wordsPath, { force: true });
    await Bun.write(wordsPath, `${words.trim()}\n`, { mode: 0o600 });
    await chmod(wordsPath, 0o600);
}

await Bun.write(hookPath, hookText);
await chmod(hookPath, 0o755);

console.log(
    `The search for secrets now looks at every push from ${sharedFolder}.`,
);
if (!(await Bun.file(wordsPath).exists())) {
    console.log(
        'There is no list of private words yet: set SHOP_PRIVATE_WORDS and install again.',
    );
}
