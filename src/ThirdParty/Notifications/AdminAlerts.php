<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications;

use App\Core\Bootable;
use App\ThirdParty\Notifications\Emails\AdminAlertMail;
use App\ThirdParty\Notifications\Emails\Reading\MailRow;

final class AdminAlerts implements Bootable
{
    /** @var array<int, true> */
    private array $notifiedUsers = [];

    public function boot(): void
    {
        add_action('user_register', [$this, 'onNewUser']);
        add_filter('wp_send_new_user_notification_to_admin', [$this, 'sendCoreAdminNotification'], 10, 2);
    }

    public function sendCoreAdminNotification(bool $send, \WP_User $user): bool
    {
        return $send && !isset($this->notifiedUsers[$user->ID]);
    }

    public function onNewUser(int $userId): void
    {
        if (isset($this->notifiedUsers[$userId])) {
            return;
        }
        $user = get_userdata($userId);
        if (!($user instanceof \WP_User)) {
            return;
        }

        $subject = sprintf(__('Nieuw account: %s', 'minomarkt'), $user->display_name);

        if (!AdminAlertMail::send(
            $subject,
            __('Nieuw account aangemaakt', 'minomarkt'),
            [],
            admin_url('user-edit.php?user_id=' . $userId),
            __('Gebruiker bekijken', 'minomarkt'),
            [
                new MailRow(__('Naam:', 'minomarkt'), $user->display_name),
                new MailRow(__('E-mail:', 'minomarkt'), $user->user_email),
                new MailRow(__('Geregistreerd:', 'minomarkt'), $user->user_registered),
            ],
        )) {
            error_log(sprintf('[Mino Admin Alerts] new-account e-mail was not sent for user %d', $userId));

            return;
        }
        $this->notifiedUsers[$userId] = true;
    }
}
