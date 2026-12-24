<?php

declare(strict_types=1);

namespace App\ThirdParty\Account;

use App\Core\Cache\Cache;
use App\Core\Cache\CacheGroup;
use App\Core\Feedback\SessionNotices;
use App\Helpers\Toast;
use App\Helpers\ToastType;

final class AccountFlashNotice
{
    private const TTL = 60;

    public static function keep(int $userId, Toast $toast): void
    {
        if ($userId > 0) {
            Cache::for(CacheGroup::FlashNotice, self::TTL)->set((string) $userId, ['message' => $toast->message, 'type' => self::noticeType($toast->type)]);
        }
    }

    public static function say(Toast $toast): void
    {
        if (is_user_logged_in()) {
            self::keep(get_current_user_id(), $toast);

            return;
        }

        $session = WC()->session;
        if ($session instanceof \WC_Session_Handler) {
            $session->set_customer_session_cookie(true);
        }
        wc_add_notice($toast->message, self::noticeType($toast->type), SessionNotices::staying());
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

    private static function noticeType(ToastType $type): string
    {
        return match ($type) {
            ToastType::Error => 'error',
            ToastType::Success => 'success',
            ToastType::Info => 'notice',
        };
    }
}
