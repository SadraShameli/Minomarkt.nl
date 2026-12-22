<?php

declare(strict_types=1);

namespace App\ThirdParty\GravityForms;

use App\Core\Bootable;
use App\ThirdParty\Notifications\Emails\EmailBrand;

final class NotificationBranding implements Bootable
{
    public function boot(): void
    {
        if (!class_exists(\GFAPI::class)) {
            return;
        }

        add_filter('gform_notification', [$this, 'fillSender']);
    }

    /**
     * @param array<string, mixed> $notification
     * @return array<string, mixed>
     */
    public function fillSender(array $notification): array
    {
        $brand = EmailBrand::context();

        if (trim((string) ($notification['fromName'] ?? '')) === '' && $brand['brand_name'] !== '') {
            $notification['fromName'] = $brand['brand_name'];
        }

        if (trim((string) ($notification['from'] ?? '')) === '' && $brand['brand_email'] !== '') {
            $notification['from'] = $brand['brand_email'];
        }

        return $notification;
    }
}
