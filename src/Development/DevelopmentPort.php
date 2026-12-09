<?php

declare(strict_types=1);

namespace App\Development;

enum DevelopmentPort: string
{
    case Http = 'MINOMARKT_HTTP_PORT';
    case Https = 'MINOMARKT_HTTPS_PORT';
    case Vite = 'MINOMARKT_VITE_PORT';
    case PhpMyAdmin = 'MINOMARKT_PHPMYADMIN_PORT';

    public function host(): string
    {
        return $this === self::Vite ? '127.0.0.1' : 'localhost';
    }
}
