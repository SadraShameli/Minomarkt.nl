<?php

declare(strict_types=1);

namespace App\ThirdParty\Newsletter\Brevo;

use App\Core\Http\JsonHttpClient;
use App\ThirdParty\Newsletter\AbstractNewsletterProviderDefinition;
use App\ThirdParty\Newsletter\NewsletterProviderInterface;
use App\ThirdParty\Newsletter\NewsletterProviderSettings;
use StoutLogic\AcfBuilder\FieldsBuilder;

final class BrevoFieldDefinition extends AbstractNewsletterProviderDefinition
{
    private const FIELD_API_KEY = 'newsletter_api_key';

    private const FIELD_LIST_ID = 'newsletter_list_id';

    public function registerFields(FieldsBuilder $fields): void
    {
        $fields
            ->addText(self::FIELD_API_KEY, [
                'label' => 'Brevo API-sleutel',
                'instructions' => 'API key v3 uit je Brevo-account.',
                'conditional_logic' => $this->conditionalLogic(),
            ])
            ->addNumber(self::FIELD_LIST_ID, [
                'label' => 'Brevo lijst-ID',
                'instructions' => 'ID van de contactenlijst waarop wordt ingeschreven.',
                'min' => 0,
                'conditional_logic' => $this->conditionalLogic(),
            ]);
    }

    /**
     * @return list<string>
     */
    public function fieldNames(): array
    {
        return [self::FIELD_API_KEY, self::FIELD_LIST_ID];
    }

    /**
     * @param array<string, mixed> $data
     */
    public function settingsFrom(array $data): NewsletterProviderSettings
    {
        return new BrevoSettings(
            apiKey: trim((string) ($data[self::FIELD_API_KEY] ?? '')),
            listId: (int) ($data[self::FIELD_LIST_ID] ?? 0),
        );
    }

    public function build(NewsletterProviderSettings $settings, JsonHttpClient $http): NewsletterProviderInterface
    {
        if (!$settings instanceof BrevoSettings) {
            throw new \InvalidArgumentException(BrevoSettings::class . ' expected');
        }

        return new BrevoNewsletterProvider($this->type(), $settings, $http);
    }
}
