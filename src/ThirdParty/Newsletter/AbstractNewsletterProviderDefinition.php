<?php

declare(strict_types=1);

namespace App\ThirdParty\Newsletter;

use App\Core\Http\JsonHttpClient;
use StoutLogic\AcfBuilder\FieldsBuilder;

abstract class AbstractNewsletterProviderDefinition implements NewsletterProviderDefinition
{
    public function __construct(private readonly NewsletterProviderType $type)
    {
    }

    public function type(): NewsletterProviderType
    {
        return $this->type;
    }

    abstract public function registerFields(FieldsBuilder $fields): void;

    /**
     * @return list<string>
     */
    abstract public function fieldNames(): array;

    /**
     * @param array<string, mixed> $data
     */
    abstract public function settingsFrom(array $data): NewsletterProviderSettings;

    abstract public function build(NewsletterProviderSettings $settings, JsonHttpClient $http): NewsletterProviderInterface;

    /**
     * @return list<list<array{field: string, operator: string, value: string}>>
     */
    protected function conditionalLogic(): array
    {
        return [[
            ['field' => NewsletterProviderType::FIELD_NAME, 'operator' => '==', 'value' => $this->type->value],
        ]];
    }

    protected function fieldName(string $suffix): string
    {
        return $this->type->value . '_' . $suffix;
    }
}
