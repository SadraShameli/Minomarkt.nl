<?php

declare(strict_types=1);

namespace App\Profiling;

final readonly class SessionStore
{
    private const string OPTION = 'mino_profile_session';

    public function current(): ?ProfileSession
    {
        $stored = wp_load_alloptions()[self::OPTION] ?? null;
        $session = is_string($stored) ? ProfileSession::fromJson($stored) : null;

        return $session?->isOpen(time()) === true ? $session : null;
    }

    public function save(ProfileSession $session): void
    {
        update_option(self::OPTION, (string) wp_json_encode($session), true);
    }

    public function clear(): void
    {
        delete_option(self::OPTION);
    }
}
