<?php

declare(strict_types=1);

namespace App\ThirdParty\Newsletter;

use App\ThirdParty\Notifications\Emails\EmailBrand;
use Timber\Timber;

final class NewsletterInvitation
{
    private const string LINK = 'https://bevestigen.invalid/';

    public static function subject(): string
    {
        return __('Bevestig je aanmelding voor onze nieuwsbrief', 'minomarkt');
    }

    public static function html(string $link): string
    {
        $html = (string) Timber::compile('emails/newsletter-confirm.twig', array_merge(EmailBrand::context(), [
            'heading' => __('Nog één klik', 'minomarkt'),
            'url' => self::LINK,
        ]));

        return str_replace(self::LINK, $link, $html);
    }
}
