<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Emails\Testing;

final class WooEmails
{
    /**
     * @template T of \WC_Email
     * @param class-string<T> $class
     * @return T
     */
    public static function get(string $class): \WC_Email
    {
        foreach (WC()->mailer()->get_emails() as $email) {
            if ($email instanceof $class) {
                return clone $email;
            }
        }

        throw new \RuntimeException(sprintf('%s is not a registered WooCommerce mail.', $class));
    }
}
