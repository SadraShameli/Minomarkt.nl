<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\Options;

use App\ThirdParty\ACF\Base\BaseOptions;
use App\ThirdParty\Newsletter\NewsletterProviderType;
use App\ThirdParty\Newsletter\NewsletterWebhookSecret;

final class OptionsNewsletter extends BaseOptions
{
    public static string $pageTitle = 'Nieuwsbrief';

    public static string $menuTitle = 'Nieuwsbrief';

    public static string $menuSlug = 'newsletter';

    protected bool $isMain = false;

    protected function getParentSlug(): string
    {
        return OptionsGeneral::$menuSlug;
    }

    protected function addFields(): void
    {
        $this->fields
            ->addTrueFalse('newsletter_enabled', [
                'label' => 'Nieuwsbrief inschakelen',
                'instructions' => 'Synchroniseer de nieuwsbrief-voorkeur met de gekozen e-mailprovider.',
                'ui' => 1,
                'default_value' => 0,
            ])
            ->addSelect(NewsletterProviderType::FIELD_NAME, [
                'label' => 'E-mailprovider',
                'choices' => NewsletterProviderType::choices(),
                'default_value' => NewsletterProviderType::Brevo->value,
                'allow_null' => 0,
                'return_format' => 'value',
            ]);

        foreach (NewsletterProviderType::cases() as $provider) {
            $provider->definition()->registerFields($this->fields);
        }

        $this->fields
            ->addText(NewsletterWebhookSecret::FIELD_SECRET, [
                'label' => 'Webhook secret',
                'instructions' => 'Automatisch gegenereerd bij opslaan. Niet handmatig bewerken.',
                'readonly' => 1,
            ])
            ->addField(NewsletterWebhookSecret::FIELD_URL, 'message', [
                'label' => 'Webhook-URL voor je e-mailprovider',
                'instructions' => 'Maak bij je e-mailprovider een webhook aan voor afmeldingen en plak deze URL. Afmeldingen bij de provider zetten dan de nieuwsbrief-voorkeur van de klant op de site uit.',
                'message' => 'Sla deze pagina op om de webhook-URL aan te maken.',
                'new_lines' => '',
                'esc_html' => 0,
            ]);
    }
}
