<?php

declare(strict_types=1);

namespace App\ThirdParty\Seo;

use App\Core\Bootable;
use App\Core\Config\OptionsRepository;
use App\Core\Content\PostStatus;
use App\Schema\SchemaNode;
use App\Shop\BrandName;
use App\Shop\ShopFacts;

/**
 * @phpstan-type OrganizationSchema array{'@type': string, '@id': string, url: string, name: string, alternateName?: list<string>, logo?: array<string, int|string>, image?: array<string, int|string>, description?: string, contactPoint?: array<string, string>, sameAs?: array<int, string>, subOrganization?: list<array{'@type': string, '@id': string, name: string, url: string}>, iso6523Code?: string, identifier?: array<string, string>}
 * @phpstan-type WebsiteSchema array{'@type': string, '@id': string, url: string, name: string, alternateName?: list<string>, encoding?: string, potentialAction?: array<string, string>, image?: array<string, int|string>}
 */
final readonly class OrganizationIdentity implements Bootable
{
    private const string OWNER_DATA_FILTER = 'wds-schema-owner-data';

    private const string SITE_DATA_FILTER = 'wds-schema-site-data';

    private const string CONTACT_TYPE = 'customer service';

    private const string LANGUAGE = 'nl';

    private const string LOGO_FRAGMENT = '#schema-organization-logo';

    private const string KVK_SCHEME = '0106';

    private const string KVK_PROPERTY = 'KvK';

    public function boot(): void
    {
        add_filter(self::OWNER_DATA_FILTER, [$this, 'align']);
        add_filter(self::SITE_DATA_FILTER, [$this, 'alignWebsite']);
    }

    /**
     * @param OrganizationSchema $schema
     * @return OrganizationSchema
     */
    public function align(array $schema): array
    {
        if ($schema['@type'] !== 'Organization') {
            return $schema;
        }

        $schema['url'] = $this->homeUrl();
        $schema['name'] = ShopFacts::name();
        $schema['alternateName'] = ShopFacts::alternateNames();
        $schema['subOrganization'] = $this->subOrganizations();

        $logo = $this->logo();
        if ($logo !== []) {
            $schema['logo'] = $logo;
        }

        $kvk = OptionsRepository::instance()->restaurant()->kvk();
        if ($kvk !== '') {
            $schema['iso6523Code'] = self::KVK_SCHEME . ':' . $kvk;
            $schema['identifier'] = [
                '@type' => 'PropertyValue',
                'propertyID' => self::KVK_PROPERTY,
                'value' => $kvk,
            ];
        }

        $phone = OptionsRepository::instance()->restaurant()->internationalPhone();
        if ($phone !== '') {
            $schema['contactPoint'] = [
                '@type' => 'ContactPoint',
                'telephone' => $phone,
                'contactType' => self::CONTACT_TYPE,
                'availableLanguage' => self::LANGUAGE,
            ];
        }

        if (trim($schema['description'] ?? '') === '') {
            $schema['description'] = ShopFacts::summary();
        }

        $urls = ShopFacts::profileUrls();
        if ($urls === []) {
            unset($schema['sameAs']);
        } else {
            $schema['sameAs'] = $urls;
        }

        return $schema;
    }

    /**
     * @param WebsiteSchema $schema
     * @return WebsiteSchema
     */
    public function alignWebsite(array $schema): array
    {
        $schema['url'] = $this->homeUrl();
        $schema['name'] = ShopFacts::name();
        $schema['alternateName'] = ShopFacts::alternateNames();

        return $schema;
    }

    /**
     * @return list<array{'@type': string, '@id': string, name: string, url: string}>
     */
    private function subOrganizations(): array
    {
        $references = [SchemaNode::Restaurant->summary(ShopFacts::name(), $this->homeUrl())];
        $storePageId = OptionsRepository::instance()->restaurant()->storePageId();
        $storeUrl = $storePageId > 0 && get_post_status($storePageId) === PostStatus::Publish->value ? get_permalink($storePageId) : false;
        if (is_string($storeUrl)) {
            $references[] = SchemaNode::Store->summary(BrandName::MinoMarkt->value, $storeUrl);
        }

        return $references;
    }

    private function homeUrl(): string
    {
        return trailingslashit((string) home_url('/'));
    }

    /**
     * @return array<string, int|string>
     */
    private function logo(): array
    {
        $image = wp_get_attachment_image_src(OptionsRepository::instance()->restaurant()->logoId(), 'full');
        if (!is_array($image)) {
            return [];
        }

        return [
            '@type' => 'ImageObject',
            '@id' => $this->homeUrl() . self::LOGO_FRAGMENT,
            'url' => $image[0],
            'contentUrl' => $image[0],
            'width' => $image[1],
            'height' => $image[2],
        ];
    }
}
