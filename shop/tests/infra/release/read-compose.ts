import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { z } from 'zod';

const serviceSchema = z.object({
    build: z
        .object({
            args: z.record(z.string(), z.string()).optional(),
            context: z.string(),
            dockerfile: z.string(),
            secrets: z.array(z.string()).optional(),
        })
        .optional(),
    command: z.array(z.string()).default([]),
    depends_on: z
        .record(z.string(), z.object({ condition: z.string() }))
        .default({}),
    deploy: z.object({
        resources: z.object({
            limits: z.object({ cpus: z.string(), memory: z.string() }),
        }),
    }),
    environment: z.record(z.string(), z.string()).default({}),
    image: z.string(),
    init: z.boolean().optional(),
    labels: z.array(z.string()).default([]),
    networks: z.array(z.string()),
    ports: z.array(z.string()).default([]),
    restart: z.string(),
    stop_grace_period: z.string().optional(),
    volumes: z.array(z.string()).default([]),
});

const composeSchema = z.object({
    networks: z.object({
        backend: z.object({ internal: z.literal(true) }),
        edge: z.object({ external: z.literal(true), name: z.string() }),
    }),
    services: z.record(z.string(), serviceSchema),
});

type ComposeService = z.infer<typeof serviceSchema>;

export const composeText = readFileSync(
    resolve(import.meta.dirname, '../../../docker-compose.production.yml'),
    'utf8',
);

export const { networks, services } = composeSchema.parse(
    Bun.YAML.parse(composeText),
);

export function findService(name: string): ComposeService {
    const service = services[name];
    if (service === undefined) {
        throw new Error(`The compose file has no service ${name}`);
    }
    return service;
}
