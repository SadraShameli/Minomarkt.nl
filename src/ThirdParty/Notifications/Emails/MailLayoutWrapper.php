<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Emails;

use App\Core\Bootable;
use Timber\Timber;

final class MailLayoutWrapper implements Bootable
{
    private const int PRIORITY = 1000;

    private const string TEMPLATE = 'emails/body.twig';

    private const string LOG_FORMAT = 'Minomarkt mail layout: %s could not be rendered, "%s" is sent unwrapped.';

    public function boot(): void
    {
        add_filter('wp_mail', [$this, 'wrap'], self::PRIORITY);
    }

    /**
     * @param array<string, mixed> $args
     * @return array<string, mixed>
     */
    public function wrap(array $args): array
    {
        $mail = OutgoingMail::fromArgs($args);
        if (trim($mail->message) === '' || EmailBrand::isBranded($mail->message)) {
            return $args;
        }

        $body = $mail->contentType()->bodyHtml($mail->message);
        if ($body === null) {
            return $args;
        }

        $html = Timber::compile(self::TEMPLATE, array_merge(EmailBrand::context(), [
            'heading' => $mail->heading(),
            'body' => $body,
        ]));
        if (!is_string($html) || trim($html) === '') {
            error_log(sprintf(self::LOG_FORMAT, self::TEMPLATE, $mail->subject));

            return $args;
        }

        return $mail->withHtmlMessage($html);
    }
}
