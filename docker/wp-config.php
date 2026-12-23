<?php

declare(strict_types=1);

final class MissingContainerEnvironment extends RuntimeException
{
    public function __construct(string $variable)
    {
        parent::__construct('Missing required environment variable: ' . $variable);
    }
}

final class InvalidContainerEnvironment extends RuntimeException
{
    public function __construct(string $variable)
    {
        parent::__construct('Invalid environment variable: ' . $variable);
    }
}

final class ContainerConfiguration
{
    private const string HOME = 'WP_HOME';
    private const string SITE_URL = 'WP_SITEURL';
    private const string ENVIRONMENT = 'WP_ENVIRONMENT_TYPE';
    private const string TABLE_PREFIX = 'WORDPRESS_TABLE_PREFIX';
    private const string DEBUG = 'WP_DEBUG';
    private const string DEBUG_LOG = 'WP_DEBUG_LOG';
    private const string ERROR_LOG = 'MINO_ERROR_LOG';
    private const string REMOTE_UPLOADS = 'REMOTE_UPLOADS';
    private const string REDIS_HOST = 'WP_REDIS_HOST';
    private const string REDIS_PREFIX = 'WP_REDIS_PREFIX';
    private const string OBJECTCACHE_TOKEN = 'OBJECTCACHE_TOKEN';
    private const string MEMORY_LIMIT = 'PHP_MEMORY_LIMIT';
    private const string CACHE_DISABLED = 'MINO_CACHE_DISABLED';
    private const string MEASURE_HERE = 'MINO_MEASURE_HERE';
    private const array REDIS_DEFAULTS = [
        'client' => 'phpredis',
        'serializer' => 'php',
        'compression' => 'lz4',
        'timeout' => 0.5,
        'read_timeout' => 0.5,
        'retry_interval' => 10,
        'retries' => 3,
        'backoff' => 'smart',
        'persistent' => true,
        'async_flush' => true,
        'split_alloptions' => true,
        'prefetch' => true,
        'strict' => true,
        'debug' => false,
        'save_commands' => false,
        'updates' => false,
    ];
    private const array REQUIRED_CONSTANTS = [
        'DB_HOST' => 'WORDPRESS_DB_HOST',
        'DB_NAME' => 'WORDPRESS_DB_NAME',
        'DB_USER' => 'WORDPRESS_DB_USER',
        'DB_PASSWORD' => 'WORDPRESS_DB_PASSWORD',
    ];
    private const array ENVIRONMENTS = ['local', 'development', 'staging', 'production'];

    public function configure(): string
    {
        foreach (self::REQUIRED_CONSTANTS as $constant => $variable) {
            define($constant, $this->required($variable));
        }

        $home = $this->url(self::HOME, $this->required(self::HOME));
        $siteUrl = $this->url(self::SITE_URL, $this->optional(self::SITE_URL, $home));
        $environment = $this->optional(self::ENVIRONMENT, 'production');
        $tablePrefix = $this->optional(self::TABLE_PREFIX, 'wp_');
        $redisHost = $this->optional(self::REDIS_HOST, '');
        $remoteUploads = $this->optional(self::REMOTE_UPLOADS, '');
        $memoryLimit = ini_get('memory_limit');

        if ($memoryLimit === false || $memoryLimit === '') {
            throw new InvalidContainerEnvironment(self::MEMORY_LIMIT);
        }

        if (!in_array($environment, self::ENVIRONMENTS, true)) {
            throw new InvalidContainerEnvironment(self::ENVIRONMENT);
        }

        $development = !App\Helpers\WordPressAuthentication::requiresExternalKeys($environment);
        $this->configureAuthentication($development);
        $cacheDisabled = $this->boolean(self::CACHE_DISABLED, $development);

        if (preg_match('/^[A-Za-z0-9_]+$/D', $tablePrefix) !== 1) {
            throw new InvalidContainerEnvironment(self::TABLE_PREFIX);
        }

        define('DB_CHARSET', 'utf8mb4');
        define('DB_COLLATE', '');
        define('WP_HOME', $home);
        define('WP_SITEURL', $siteUrl);
        define('WP_ENV', $environment);
        define('WP_ENVIRONMENT_TYPE', $environment);
        define('WP_MEMORY_LIMIT', $memoryLimit);
        define('WP_MAX_MEMORY_LIMIT', $memoryLimit);
        define('WP_DEBUG', $this->boolean(self::DEBUG, false));
        define('WP_DEBUG_LOG', $this->debugLog());
        define('WP_DEBUG_DISPLAY', false);
        define('MINO_ERROR_LOG', $this->optional(self::ERROR_LOG, '/proc/self/fd/2'));
        define('MINO_CACHE_DISABLED', $cacheDisabled);
        define('MINO_MEASURE_HERE', $this->boolean(self::MEASURE_HERE, false));
        define('WP_CACHE', !$cacheDisabled);
        define('DISABLE_WP_CRON', true);
        define('DISALLOW_FILE_MODS', !$development);
        define('AUTOMATIC_UPDATER_DISABLED', true);
        define('WP_REDIS_DISABLED', $cacheDisabled || $redisHost === '');
        define('MINO_OBJECT_CACHE_ATOMIC_INCR', true);

        if ($redisHost !== '') {
            define('WP_REDIS_CONFIG', [
                'token' => $this->required(self::OBJECTCACHE_TOKEN),
                'host' => $redisHost,
                'port' => 6379,
                'database' => 0,
                'prefix' => $this->optional(self::REDIS_PREFIX, $tablePrefix),
                ...self::REDIS_DEFAULTS,
            ]);
        }

        if ($remoteUploads !== '') {
            define('REMOTE_UPLOADS', $this->url(self::REMOTE_UPLOADS, $remoteUploads));
        }

        $forwardedProtocol = $_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '';

        if (is_string($forwardedProtocol) && in_array('https', array_map('trim', explode(',', $forwardedProtocol)), true)) {
            $_SERVER['HTTPS'] = 'on';
        }

        return $tablePrefix;
    }

    private function configureAuthentication(bool $development): void
    {
        foreach (App\Helpers\WordPressAuthentication::cases() as $authentication) {
            $variable = $authentication->environmentVariable();
            $value = $development ? $this->optional($variable, '') : $this->required($variable);
            if ($value === '') {
                continue;
            }

            define($authentication->value, $value);
        }

        if (!$development) {
            App\Helpers\WordPressAuthentication::assertConfigured();
        }
    }

    private function required(string $variable): string
    {
        $value = getenv($variable);

        if ($value === false || $value === '') {
            throw new MissingContainerEnvironment($variable);
        }

        return $value;
    }

    private function optional(string $variable, string $default): string
    {
        $value = getenv($variable);

        return $value === false || $value === '' ? $default : $value;
    }

    private function url(string $variable, string $value): string
    {
        if (filter_var($value, FILTER_VALIDATE_URL) === false || !in_array(parse_url($value, PHP_URL_SCHEME), ['http', 'https'], true)) {
            throw new InvalidContainerEnvironment($variable);
        }

        return rtrim($value, '/');
    }

    private function boolean(string $variable, bool $default): bool
    {
        $value = filter_var($this->optional($variable, $default ? 'true' : 'false'), FILTER_VALIDATE_BOOLEAN, FILTER_NULL_ON_FAILURE);

        if ($value === null) {
            throw new InvalidContainerEnvironment($variable);
        }

        return $value;
    }

    private function debugLog(): bool|string
    {
        $value = $this->optional(self::DEBUG_LOG, '/proc/self/fd/2');
        $boolean = filter_var($value, FILTER_VALIDATE_BOOLEAN, FILTER_NULL_ON_FAILURE);

        if ($boolean !== null) {
            return $boolean;
        }

        if (!str_starts_with($value, '/')) {
            throw new InvalidContainerEnvironment(self::DEBUG_LOG);
        }

        return $value;
    }
}

if (!defined('ABSPATH')) {
    define('ABSPATH', __DIR__ . '/');
}

require_once ABSPATH . 'wp-content/themes/minomarkt/src/Helpers/InvalidWordPressAuthentication.php';
require_once ABSPATH . 'wp-content/themes/minomarkt/src/Helpers/WordPressAuthentication.php';

$table_prefix = (new ContainerConfiguration())->configure();

require_once ABSPATH . 'wp-settings.php';
