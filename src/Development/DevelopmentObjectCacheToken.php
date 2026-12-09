<?php

declare(strict_types=1);

namespace App\Development;

final class DevelopmentObjectCacheToken
{
    private const int TOKEN_LENGTH = 60;

    public function read(): string
    {
        $composerHome = getenv('COMPOSER_HOME');
        $directory = $composerHome === false || $composerHome === '' ? getenv('HOME') . '/.composer' : $composerHome;
        $path = $directory . '/auth.json';
        if (!is_readable($path)) {
            throw new DevelopmentEnvironmentFailed('set OBJECTCACHE_TOKEN or configure Object Cache Pro in Composer auth.json');
        }
        $contents = file_get_contents($path);
        if ($contents === false) {
            throw new DevelopmentEnvironmentFailed('cannot read Composer authentication settings');
        }
        try {
            $auth = json_decode($contents, true, flags: JSON_THROW_ON_ERROR);
        } catch (\JsonException) {
            throw new DevelopmentEnvironmentFailed('Composer authentication settings contain invalid JSON');
        }
        $basic = is_array($auth) ? ($auth['http-basic'] ?? null) : null;
        $credentials = is_array($basic) ? ($basic['objectcache.pro'] ?? null) : null;
        $token = is_array($credentials) ? ($credentials['password'] ?? null) : null;
        if (!is_string($token) || strlen($token) !== self::TOKEN_LENGTH) {
            throw new DevelopmentEnvironmentFailed('Composer authentication settings do not contain a valid Object Cache Pro token');
        }

        return $token;
    }
}
