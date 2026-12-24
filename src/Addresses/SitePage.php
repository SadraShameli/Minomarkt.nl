<?php

declare(strict_types=1);

namespace App\Addresses;

use App\Core\Config\OptionsRepository;
use App\Core\Content\PostStatus;

enum SitePage: string
{
    case About = 'about_page';
    case Catering = 'catering_page';
    case Contact = 'contact_page';
    case CookiePolicy = 'cookie_policy_page';
    case KnowledgeBase = 'knowledge_base_page';
    case Menu = 'menu_page';
    case PrivacyPolicy = 'wp_page_for_privacy_policy';
    case Store = 'store_page';

    public static function pathOf(string $url): string
    {
        return trim(rawurldecode((string) wp_parse_url($url, PHP_URL_PATH)), '/');
    }

    public function firstPath(): string
    {
        return match ($this) {
            self::About => 'over-ons',
            self::Catering => 'catering',
            self::Contact => 'contact',
            self::CookiePolicy => 'cookiebeleid',
            self::KnowledgeBase => 'kennisbank',
            self::Menu => 'menu',
            self::PrivacyPolicy => 'privacybeleid',
            self::Store => 'winkel',
        };
    }

    public function chosenId(): int
    {
        $value = $this === self::PrivacyPolicy ? get_option($this->value) : OptionsRepository::instance()->raw()[$this->value];

        return is_numeric($value) ? max(0, (int) $value) : 0;
    }

    public function id(): int
    {
        $chosen = $this->chosenId();

        return $chosen > 0 ? $chosen : get_page_by_path($this->firstPath())->ID ?? 0;
    }

    public function isCurrent(): bool
    {
        $chosen = $this->chosenId();

        return is_page($chosen > 0 ? $chosen : $this->firstPath());
    }

    public function url(): string
    {
        $id = $this->id();

        return $id > 0 && get_post_status($id) === PostStatus::Publish->value ? (string) get_permalink($id) : '';
    }

    public function isLinkedBy(string $url): bool
    {
        $path = self::pathOf($url);
        $id = $this->id();

        return $path !== '' && ($path === $this->firstPath() || $path === self::pathOf($this->url()) || ($id > 0 && FormerAddresses::Pages->idOf($path) === $id));
    }

    public function post(): \WP_Post
    {
        $id = $this->id();
        $page = $id > 0 ? get_post($id) : null;

        return $page ?? throw new \RuntimeException(sprintf('The page "%s" does not exist.', $this->firstPath()));
    }
}
