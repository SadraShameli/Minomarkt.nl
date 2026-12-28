import utils = require('@medusajs/framework/utils');
import mode = require('@minomarkt/shared/mode');
import database = require('./src/database-pool');
import settings = require('./src/environment');
import session = require('./src/lib/session');
import own = require('./src/modules/index');

const environment = settings.readEnvironment();
const redisUrl = environment.REDIS_URL;
const searchPrefix = mode.searchPrefix(mode.readMode());
const isHttps = environment.DASHBOARD_ADDRESS.startsWith('https:');

module.exports = utils.defineConfig({
    projectConfig: {
        databaseUrl: environment.MEDUSA_DATABASE_URL,
        databaseDriverOptions: {
            pool: database.DATABASE_POOL,
        },
        redisUrl,
        workerMode: environment.WORKER_MODE,
        cookieOptions: { path: '/', sameSite: 'lax', secure: isHttps },
        sessionOptions: {
            name: isHttps ? '__Host-medusa' : 'medusa',
            ttl: session.STAFF_SESSION_MS,
        },
        http: {
            storeCors: environment.SITE_ADDRESS,
            adminCors: environment.DASHBOARD_ADDRESS,
            authCors: environment.DASHBOARD_ADDRESS,
            authMethodsPerActor: { user: ['emailpass'] },
            jwtSecret: environment.JWT_SECRET,
            cookieSecret: environment.COOKIE_SECRET,
        },
    },
    admin: {
        disable:
            environment.WORKER_MODE === settings.WorkerMode.Worker ||
            environment.DASHBOARD === settings.Dashboard.Off,
        vite: () => ({
            build: {
                rolldownOptions: {
                    output: {
                        codeSplitting: {
                            groups: [
                                {
                                    name: 'packages',
                                    tags: ['$initial'],
                                    test: /node_modules(?!.*dashboard[\\/]dist[\\/]app\.mjs)/,
                                },
                            ],
                        },
                    },
                },
            },
            resolve: { tsconfigPaths: true },
        }),
    },
    plugins: [
        {
            resolve: '@medusajs/cloud',
            options: { disabled: true },
        },
    ],
    modules: [
        {
            resolve: '@medusajs/medusa/auth',
            options: {
                mfa: {
                    disable_policy: 'session',
                    encryption_key: environment.MFA_ENCRYPTION_KEY,
                },
                providers: [
                    {
                        resolve: '@medusajs/medusa/auth-emailpass',
                        id: 'emailpass',
                    },
                    {
                        resolve: './src/modules/google-sign-in',
                        id: 'google',
                    },
                ],
            },
        },
        {
            resolve: '@medusajs/medusa/event-bus-redis',
            options: {
                redisUrl,
                jobOptions: {
                    attempts: 5,
                    backoff: { type: 'exponential', delay: 5000 },
                },
                workerOptions: { concurrency: database.CONNECTIONS },
            },
        },
        {
            resolve: '@medusajs/medusa/workflow-engine-redis',
            options: {
                redis: {
                    jobWorkerOptions: { concurrency: database.CONNECTIONS },
                    redisUrl,
                },
            },
        },
        {
            resolve: '@medusajs/medusa/locking',
            options: {
                waitLockingTimeout: 30,
                providers: [
                    {
                        resolve: '@medusajs/medusa/locking-redis',
                        id: 'locking-redis',
                        is_default: true,
                        options: { redisUrl },
                    },
                ],
            },
        },
        {
            resolve: '@medusajs/medusa/caching',
            options: {
                providers: [
                    {
                        resolve: '@medusajs/medusa/caching-redis',
                        id: 'caching-redis',
                        is_default: true,
                        options: { redisUrl },
                    },
                ],
            },
        },
        {
            resolve: '@medusajs/medusa/notification',
            options: {
                providers: [
                    {
                        resolve: './src/modules/lettermint',
                        id: 'lettermint',
                        options: { channels: ['email'] },
                    },
                    {
                        resolve: './src/modules/bird',
                        id: 'bird',
                        options: { channels: ['sms'] },
                    },
                    {
                        resolve: './src/modules/telegram-chat',
                        id: 'telegram-chat',
                        options: { channels: ['telegram'] },
                    },
                    {
                        resolve: '@medusajs/medusa/notification-local',
                        id: 'local',
                        options: { channels: ['feed'] },
                    },
                ],
            },
        },
        {
            resolve: '@medusajs/medusa/search',
            options: {
                index_prefix: searchPrefix,
                default_provider: 'search-postgres',
                providers: [
                    {
                        resolve: '@medusajs/medusa/search-postgres',
                        id: 'postgres',
                        options: { language: 'dutch' },
                    },
                    {
                        resolve: './src/modules/algolia',
                        id: 'algolia',
                        options: { index_prefix: searchPrefix },
                    },
                ],
            },
        },
        {
            resolve: '@medusajs/medusa/analytics',
            options: {
                providers: [
                    {
                        resolve: './src/modules/google-analytics',
                        id: 'google-analytics',
                    },
                ],
            },
        },
        ...own.shopModules,
    ],
});
