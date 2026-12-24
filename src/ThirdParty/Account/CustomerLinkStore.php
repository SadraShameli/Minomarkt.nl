<?php

declare(strict_types=1);

namespace App\ThirdParty\Account;

final class CustomerLinkStore implements AccountLinkStore
{
    public const string CUSTOMER = 'user_id';

    public const string CREATED = 'created';

    private const string EXPIRES = 'expires';

    private const string PREFIX = 'mino_link_';

    public function put(string $key, array $payload, int $seconds): bool
    {
        $userId = (int) ($payload[self::CUSTOMER] ?? 0);
        if ($userId <= 0) {
            return false;
        }

        foreach (array_keys(array_filter($this->all($userId), self::isExpired(...))) as $expired) {
            delete_user_meta($userId, $expired);
        }

        return add_user_meta($userId, self::PREFIX . $key, [
            ...$payload,
            self::CREATED => time(),
            self::EXPIRES => time() + $seconds,
        ], true) !== false;
    }

    public function get(string $key): ?array
    {
        $owners = get_users(['meta_key' => self::PREFIX . $key, 'meta_compare' => 'EXISTS', 'fields' => 'ID', 'number' => 1]);
        $payload = $owners !== [] ? get_user_meta((int) $owners[0], self::PREFIX . $key, true) : null;

        return is_array($payload) && !self::isExpired($payload) ? $payload : null;
    }

    public function forget(string $key): void
    {
        delete_metadata('user', 0, self::PREFIX . $key, '', true);
    }

    public function forgetSince(int $userId, int $created): void
    {
        foreach ($this->all($userId) as $name => $payload) {
            if ($userId > 0 && (int) ($payload[self::CREATED] ?? 0) >= $created) {
                delete_user_meta($userId, $name);
            }
        }
    }

    /**
     * @return array<string, array<mixed>>
     */
    public function all(int $userId): array
    {
        $found = [];
        foreach ($userId > 0 ? (array) get_user_meta($userId) : [] as $name => $values) {
            $payload = str_starts_with((string) $name, self::PREFIX) ? get_user_meta($userId, (string) $name, true) : null;
            if (is_array($payload)) {
                $found[(string) $name] = $payload;
            }
        }

        return $found;
    }

    /**
     * @param array<mixed> $payload
     */
    private static function isExpired(array $payload): bool
    {
        return (int) ($payload[self::EXPIRES] ?? 0) < time();
    }
}
