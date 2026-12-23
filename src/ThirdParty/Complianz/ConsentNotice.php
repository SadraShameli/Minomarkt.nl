<?php

declare(strict_types=1);

namespace App\ThirdParty\Complianz;

use App\Core\StorefrontPage;
use Timber\Timber;

final class ConsentNotice
{
    private const string VIEW = 'legal/consent-notice.twig';

    private const string COOKIE_POLICY = 'cookie-statement';

    public static function render(bool $opensByItself): string
    {
        return (string) Timber::compile(self::VIEW, [
            'cards' => ConsentCard::cases(),
            'placement' => ConsentPlacement::current()->value,
            'policyUrl' => (string) cmplz_get_document_url(self::COOKIE_POLICY),
            'opensByItself' => $opensByItself,
            'canBeReopened' => StorefrontPage::Legal->isPresent(),
        ]);
    }
}
