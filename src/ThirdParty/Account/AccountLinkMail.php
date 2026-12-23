<?php

declare(strict_types=1);

namespace App\ThirdParty\Account;

use App\ThirdParty\Notifications\Emails\EmailBrand;
use Timber\Timber;

final readonly class AccountLinkMail
{
    public function __construct(
        private string $subject,
        private string $introduction,
        private string $button,
        private string $url,
        private string $footnote = '',
        private string $privacyUrl = '',
    ) {
    }

    public function send(string $address): bool
    {
        if (!AccountMailBudget::spend()) {
            return false;
        }

        $body = (string) Timber::compile('emails/magic-link.twig', array_merge(EmailBrand::context(), [
            'heading' => $this->subject,
            'intro' => $this->introduction,
            'button_label' => $this->button,
            'privacy_url' => $this->privacyUrl,
            'url' => esc_url($this->url),
            'expiry_notice' => $this->footnote,
        ]));

        return wp_mail($address, $this->subject, $body, ['Content-Type: text/html; charset=UTF-8']);
    }

    public static function expiry(AccountLink $link): string
    {
        return sprintf(
            /* translators: %d: token TTL in minutes */
            __('Deze link verloopt over %d minuten en werkt eenmalig.', 'minomarkt'),
            $link->minutes(),
        );
    }
}
