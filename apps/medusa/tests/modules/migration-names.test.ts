import { globSync } from 'node:fs';
import path from 'node:path';

import { SOURCE_FOLDER } from '@minomarkt/medusa/tests/folders';
import { expect, it } from 'vitest';

const MODULES = path.join(SOURCE_FOLDER, 'modules');

it('gives each migration of all modules a name of its own', () => {
    const names = globSync('*/migrations/Migration*.ts', { cwd: MODULES }).map(
        (file) => path.basename(file),
    );
    expect(names.length).toBeGreaterThan(0);
    expect(names).toHaveLength(new Set(names).size);
});
