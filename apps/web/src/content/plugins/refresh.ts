import type { Plugin } from 'payload';

import {
    refreshAfterChange,
    refreshAfterDelete,
    refreshAfterGlobal,
} from '~/content/hooks/refresh';

const NOT_ON_THE_SITE: ReadonlySet<string> = new Set([
    'earlier-photos',
    'unknown-addresses',
    'users',
]);

export const refresh: Plugin = (config) => ({
    ...config,
    collections: config.collections?.map((collection) =>
        NOT_ON_THE_SITE.has(collection.slug)
            ? collection
            : {
                  ...collection,
                  hooks: {
                      ...collection.hooks,
                      afterChange: [
                          ...(collection.hooks?.afterChange ?? []),
                          refreshAfterChange,
                      ],
                      afterDelete: [
                          ...(collection.hooks?.afterDelete ?? []),
                          refreshAfterDelete,
                      ],
                  },
              },
    ),
    globals: config.globals?.map((global) => ({
        ...global,
        hooks: {
            ...global.hooks,
            afterChange: [
                ...(global.hooks?.afterChange ?? []),
                refreshAfterGlobal,
            ],
        },
    })),
});
