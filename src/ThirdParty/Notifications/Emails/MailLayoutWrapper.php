<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Emails;

use App\Core\Bootable;
use Timber\Timber;

final class MailLayoutWrapper implements Bootable
{
    private const int PRIORITY = 1000;

    private const int PREHEADER_LENGTH = 140;

    private const string TEMPLATE = 'emails/body.twig';

    private const string LOG_FORMAT = 'Minomarkt mail layout: %s could not be rendered, "%s" is sent unwrapped.';

    public function boot(): void
    {
        add_filter('wp_mail', [$this, 'wrap'], self::PRIORITY);
        add_filter('woocommerce_mail_style_inline_callback', [$this, 'keepBrandedStyles'], 10, 2);
    }

    public function keepBrandedStyles(mixed $callback, mixed $content): mixed
    {
        return is_string($content) && EmailBrand::isBranded($content)
            ? static fn (string $html): string => $html
            : $callback;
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

        $content = $mail->contentType()->reader()?->read($mail->message, $mail->heading());
        if ($content === null || $content->blocks === []) {
            return $args;
        }

        $html = Timber::compile(self::TEMPLATE, array_merge(EmailBrand::context(), [
            'heading' => $content->heading !== '' ? $content->heading : $mail->heading(),
            'preheader' => wp_html_excerpt($content->plain(), self::PREHEADER_LENGTH, '…'),
            'blocks' => $content->blocks,
        ]));
        if (!is_string($html) || trim($html) === '') {
            error_log(sprintf(self::LOG_FORMAT, self::TEMPLATE, $mail->subject));

            return $args;
        }

        return $mail->withHtmlMessage($html);
    }
}
