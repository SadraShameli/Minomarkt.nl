<?php

declare(strict_types=1);

namespace App\Consent;

use App\Core\Bootable;
use App\Legal\LegalPage;
use Timber\Timber;

final class ConsentNotice implements Bootable
{
    private const string VIEW = 'legal/consent-notice.twig';

    public function boot(): void
    {
        add_action('wp_footer', [$this, 'render']);
    }

    public function render(): void
    {
        $policy = LegalPage::CookiePolicy->url() !== '' ? LegalPage::CookiePolicy : LegalPage::PrivacyPolicy;

        Timber::render(self::VIEW, [
            'cards' => ConsentCard::cases(),
            'placement' => ConsentPlacement::current()->value,
            'policyUrl' => $policy->isPresent() ? '' : $policy->url(),
            'isCookieDrawn' => LegalPage::CookiePolicy->isPresent(),
        ]);
    }
}
