import { basename, resolve } from 'node:path';

const worktree = resolve(import.meta.dir, '../../..');

export function projectName(): string {
    const chosen = process.env.SHOP_PROJECT;
    if (chosen) {
        return chosen;
    }
    return `shop-${basename(worktree).toLowerCase().replaceAll(/[^a-z0-9_-]+/g, '-')}`;
}
