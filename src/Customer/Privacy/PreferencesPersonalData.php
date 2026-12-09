<?php

declare(strict_types=1);

namespace App\Customer\Privacy;

use App\Core\Config\OptionsRepository;
use App\Customer\Preferences;
use App\Helpers\AllergenConflict;
use App\ThirdParty\Newsletter\NewsletterProviderResolver;

final class PreferencesPersonalData implements PersonalDataSource
{
    private const GROUP_ID = 'mino-voorkeuren';

    public function export(int $userId): array
    {
        $preferences = Preferences::loadFor($userId);
        $consentAt = $this->newsletterConsentAt($userId);

        if (
            $preferences->allergens === []
            && $preferences->pickupWindow === Preferences::PICKUP_WINDOW_ANY
            && !$preferences->newsletter
            && $consentAt === ''
        ) {
            return [];
        }

        $fields = [
            new PersonalDataField(__('Allergieën', 'minomarkt'), implode(', ', AllergenConflict::namesFor($preferences->allergens))),
            new PersonalDataField(
                __('Voorkeur afhaaltijd', 'minomarkt'),
                $preferences->pickupWindow === Preferences::PICKUP_WINDOW_ANY ? __('Geen voorkeur', 'minomarkt') : $preferences->pickupWindow,
            ),
            new PersonalDataField(__('Nieuwsbrief', 'minomarkt'), $preferences->newsletter ? __('Ja', 'minomarkt') : __('Nee', 'minomarkt')),
        ];

        if ($consentAt !== '') {
            $fields[] = PersonalDataField::date(__('Toestemming nieuwsbrief', 'minomarkt'), $consentAt);
        }

        return [new PersonalDataItem(self::GROUP_ID, __('Voorkeuren', 'minomarkt'), self::GROUP_ID, $fields)];
    }

    public function erase(int $userId): ErasureResult
    {
        $hadNewsletterConsent = $this->newsletterConsentAt($userId) !== '';
        $removed = Preferences::forget($userId);

        if (!$hadNewsletterConsent || NewsletterProviderResolver::makeForErasure() !== null) {
            return new ErasureResult($removed, false);
        }

        $providerLabel = OptionsRepository::instance()->newsletter()->provider()->label();

        return new ErasureResult($removed, true, [
            sprintf(__('Voorkeuren: de nieuwsbriefinschrijving bij %1$s is niet gewijzigd. Verwijder het contact zo nodig bij %1$s.', 'minomarkt'), $providerLabel),
        ]);
    }

    private function newsletterConsentAt(int $userId): string
    {
        if ($userId <= 0) {
            return '';
        }

        $consentAt = get_user_meta($userId, Preferences::META_NEWSLETTER_CONSENT_AT, true);

        return is_string($consentAt) ? $consentAt : '';
    }
}
