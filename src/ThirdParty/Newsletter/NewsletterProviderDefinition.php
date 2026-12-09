<?php

declare(strict_types=1);

namespace App\ThirdParty\Newsletter;

use App\Core\Http\JsonHttpClient;
use StoutLogic\AcfBuilder\FieldsBuilder;

interface NewsletterProviderDefinition
{
    public function type(): NewsletterProviderType;

    public function registerFields(FieldsBuilder $fields): void;

    /**
     * @return list<string>
     */
    public function fieldNames(): array;

    /**
     * @param array<string, mixed> $data
     */
    public function settingsFrom(array $data): NewsletterProviderSettings;

    public function build(NewsletterProviderSettings $settings, JsonHttpClient $http): NewsletterProviderInterface;
}
