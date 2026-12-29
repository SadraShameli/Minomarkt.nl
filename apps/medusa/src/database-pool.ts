export const CONNECTIONS = 20;

const KEPT_OPEN = 2;

export const DATABASE_POOL = { max: CONNECTIONS, min: KEPT_OPEN } as const;
