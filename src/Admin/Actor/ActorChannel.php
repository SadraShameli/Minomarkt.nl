<?php

declare(strict_types=1);

namespace App\Admin\Actor;

enum ActorChannel: string
{
    case Chat = 'chat';

    case Cli = 'cli';

    case WpAdmin = 'wp_admin';

    public function label(): string
    {
        return match ($this) {
            self::Chat => 'chat',
            self::Cli => 'WP-CLI',
            self::WpAdmin => 'wp-admin',
        };
    }
}
