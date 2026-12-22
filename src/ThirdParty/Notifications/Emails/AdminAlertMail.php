<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Emails;

use App\ThirdParty\Notifications\Emails\Reading\MailRow;
use Timber\Timber;

final class AdminAlertMail
{
    /**
     * @param list<string> $paragraphs
     * @param list<MailRow> $rows
     */
    public static function send(
        string $subject,
        string $heading,
        array $paragraphs,
        ?string $actionUrl = null,
        ?string $actionLabel = null,
        array $rows = [],
    ): bool {
        $html = (string) Timber::compile('emails/admin-alert.twig', array_merge(EmailBrand::context(), [
            'heading' => $heading,
            'paragraphs' => $paragraphs,
            'rows' => $rows,
            'action_url' => $actionUrl,
            'action_label' => $actionLabel,
        ]));

        return wp_mail((string) get_option('admin_email'), $subject, $html, ['Content-Type: text/html; charset=UTF-8']);
    }
}
