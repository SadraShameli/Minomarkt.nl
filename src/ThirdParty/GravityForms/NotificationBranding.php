<?php

declare(strict_types=1);

namespace App\ThirdParty\GravityForms;

use App\Core\Bootable;
use App\ThirdParty\Notifications\Emails\EmailBrand;
use Timber\Timber;

final class NotificationBranding implements Bootable
{
    public function boot(): void
    {
        if (!class_exists(\GFAPI::class)) {
            return;
        }

        add_filter('gform_notification', [$this, 'wrap'], 10, 1);
    }

    /**
     * @param array<string, mixed> $notification
     * @return array<string, mixed>
     */
    public function wrap(array $notification): array
    {
        $brand = EmailBrand::context();

        if (trim((string) ($notification['fromName'] ?? '')) === '' && $brand['brand_name'] !== '') {
            $notification['fromName'] = $brand['brand_name'];
        }

        if (trim((string) ($notification['from'] ?? '')) === '' && $brand['brand_email'] !== '') {
            $notification['from'] = $brand['brand_email'];
        }

        $message = trim((string) ($notification['message'] ?? ''));
        if ($message === '') {
            return $notification;
        }

        $notification['message'] = (string) Timber::compile('emails/body.twig', array_merge($brand, [
            'body' => wpautop($message),
        ]));
        $notification['message_format'] = 'html';
        $notification['disableAutoformat'] = '1';

        return $notification;
    }
}
