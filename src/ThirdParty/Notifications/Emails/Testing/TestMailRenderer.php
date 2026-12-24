<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Emails\Testing;

final readonly class TestMailRenderer
{
    private const int RESET_KEY_LENGTH = 20;

    private string $resetKey;

    public function __construct()
    {
        $this->resetKey = wp_generate_password(self::RESET_KEY_LENGTH, false);
    }

    /**
     * @return list<CapturedMail>
     */
    public function render(TestMail $mail): array
    {
        $sharedResetKey = fn (string $password, int $length): string => $length === self::RESET_KEY_LENGTH ? $this->resetKey : $password;
        $hooks = array_map(static fn (\WC_Email $email): string => 'woocommerce_email_enabled_' . $email->id, array_values(WC()->mailer()->get_emails()));

        add_filter('random_password', $sharedResetKey, 10, 2);
        array_map(static fn (string $hook): bool => add_filter($hook, '__return_true', PHP_INT_MAX), $hooks);
        remove_all_actions('woocommerce_email_sent');

        try {
            return MailCapture::during($mail->send);
        } finally {
            remove_filter('random_password', $sharedResetKey, 10);
            array_map(static fn (string $hook): bool => remove_filter($hook, '__return_true', PHP_INT_MAX), $hooks);
        }
    }
}
