<?php

declare(strict_types=1);

namespace App\ThirdParty\Account;

use App\Core\Cache\Cache;
use App\Core\Cache\CacheGroup;

final class AccountFlashNotice
{
    private const TTL = 60;

    public static function success(int $userId, string $message): void
    {
        self::set($userId, $message, 'success');
    }

    public static function info(int $userId, string $message): void
    {
        self::set($userId, $message, 'notice');
    }

    public static function error(int $userId, string $message): void
    {
        self::set($userId, $message, 'error');
    }

    /**
     * @return array{message: string, type: string}|null
     */
    public static function pull(int $userId): ?array
    {
        if ($userId <= 0) {
            return null;
        }

        $store = Cache::for(CacheGroup::FlashNotice);
        $notice = $store->get((string) $userId);
        if (!is_array($notice)) {
            return null;
        }

        $store->delete((string) $userId);

        return [
            'message' => (string) ($notice['message'] ?? ''),
            'type' => (string) ($notice['type'] ?? 'notice'),
        ];
    }

    public static function flushIntoWcNotices(int $userId): void
    {
        if (!is_account_page() || $userId <= 0) {
            return;
        }

        $notice = self::pull($userId);
        if ($notice === null) {
            return;
        }

        wc_add_notice($notice['message'], $notice['type']);
    }

    private static function set(int $userId, string $message, string $type): void
    {
        if ($userId <= 0) {
            return;
        }

        Cache::for(CacheGroup::FlashNotice, self::TTL)->set((string) $userId, ['message' => $message, 'type' => $type]);
    }
}
