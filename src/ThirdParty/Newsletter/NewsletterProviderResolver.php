<?php

declare(strict_types=1);

namespace App\ThirdParty\Newsletter;

use App\Core\Config\OptionsRepository;
use App\Core\Config\Section\NewsletterOptions;
use App\Core\Http\JsonHttpClient;

final class NewsletterProviderResolver
{
    public static function isAvailable(): bool
    {
        return self::make() !== null;
    }

    public static function make(): ?NewsletterProviderInterface
    {
        $options = self::options();
        if (!$options->isEnabled()) {
            return null;
        }

        return self::build($options);
    }

    public static function makeForErasure(): ?NewsletterProviderInterface
    {
        return self::build(self::options());
    }

    public static function forWebhook(NewsletterProviderType $type): NewsletterProviderInterface
    {
        $definition = $type->definition();

        return $definition->build($definition->settingsFrom(self::scopedData($definition, self::options())), new JsonHttpClient());
    }

    private static function build(NewsletterOptions $options): ?NewsletterProviderInterface
    {
        $definition = $options->provider()->definition();
        $settings = $definition->settingsFrom(self::scopedData($definition, $options));

        return $settings->hasCredentials() ? $definition->build($settings, new JsonHttpClient()) : null;
    }

    /**
     * @return array<string, mixed>
     */
    private static function scopedData(NewsletterProviderDefinition $definition, NewsletterOptions $options): array
    {
        return array_intersect_key($options->rawData(), array_flip($definition->fieldNames()));
    }

    private static function options(): NewsletterOptions
    {
        return OptionsRepository::instance()->newsletter();
    }
}
