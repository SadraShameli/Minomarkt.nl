<?php

declare(strict_types=1);

namespace App\Development;

final class DevelopmentSite
{
    public const string HOST = 'minomarktnl.test';
    public const string LOOPBACK_ADDRESS = '127.0.0.2';
    public const string VITE_PATH = '/__vite/';

    public static function url(): string
    {
        return 'https://' . self::HOST;
    }

    public static function viteUrl(): string
    {
        return self::url() . rtrim(self::VITE_PATH, '/');
    }
}
