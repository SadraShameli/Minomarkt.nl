<?php

declare(strict_types=1);

namespace App\ThirdParty\Nextend;

use App\Core\Bootable;
use App\Core\Feedback\ToastQueue;
use App\Helpers\Toast;
use App\Helpers\ToastType;

final readonly class SocialLoginNotices implements Bootable
{
    public function __construct(private ToastQueue $toasts)
    {
    }

    public function boot(): void
    {
        add_action('wp', [$this, 'consume']);
    }

    public function consume(): void
    {
        if ((!is_account_page() && !is_checkout()) || !class_exists(\NSL\Notices::class, false)) {
            return;
        }
        $stored = \NSL\Persistent\Persistent::get(PersistentKey::Notices->value);
        $notices = is_string($stored) ? maybe_unserialize($stored) : $stored;
        if (!is_array($notices)) {
            return;
        }
        $toasts = [];
        foreach (ToastType::cases() as $type) {
            $messages = $notices[$type->value] ?? [];
            if (!is_array($messages)) {
                error_log('[Mino Nextend] Invalid notification collection.');
                return;
            }
            foreach ($messages as $message) {
                if (!is_string($message)) {
                    error_log('[Mino Nextend] Invalid notification message.');
                    return;
                }
                $toasts[] = new Toast($type, NoticeMessage::normalize($message));
            }
        }
        foreach ($toasts as $toast) {
            $this->show($toast);
        }
        \NSL\Notices::clear();
    }

    private function show(Toast $toast): void
    {
        if (!is_account_page() || is_user_logged_in()) {
            $this->toasts->add($toast);
            return;
        }

        wc_add_notice(esc_html($toast->message), match ($toast->type) {
            ToastType::Error => 'error',
            ToastType::Success => 'success',
            ToastType::Info => 'notice',
        });
    }
}
