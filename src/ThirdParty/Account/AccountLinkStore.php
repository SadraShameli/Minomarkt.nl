<?php

declare(strict_types=1);

namespace App\ThirdParty\Account;

interface AccountLinkStore
{
    /**
     * @param array<string, int|string> $payload
     */
    public function put(string $key, array $payload, int $seconds): bool;

    /**
     * @return array<mixed>|null
     */
    public function get(string $key): ?array;

    public function forget(string $key): void;
}
