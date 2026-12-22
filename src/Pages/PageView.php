<?php

declare(strict_types=1);

namespace App\Pages;

use App\Core\StorefrontPage;

enum PageView: string
{
    case About = 'about';
    case Catering = 'catering';
    case Contact = 'contact';
    case KnowledgeBase = 'knowledge-base';
    case Store = 'store';

    public static function current(): ?self
    {
        return array_find(self::cases(), static fn (self $view): bool => $view->page()->isPresent());
    }

    public function template(): string
    {
        return $this->value . '/page.twig';
    }

    /**
     * @return array<string, mixed>
     */
    public function context(\WP_Post $page): array
    {
        $blocks = PageBlocks::of($page);

        return match ($this) {
            self::About => AboutContext::build($blocks, $page),
            self::Catering => CateringContext::build($blocks, $page),
            self::Contact => ContactContext::build($blocks, $page),
            self::KnowledgeBase => KnowledgeBaseContext::build($blocks, $page),
            self::Store => StoreContext::build($blocks, $page),
        };
    }

    private function page(): StorefrontPage
    {
        return match ($this) {
            self::About => StorefrontPage::About,
            self::Catering => StorefrontPage::Catering,
            self::Contact => StorefrontPage::Contact,
            self::KnowledgeBase => StorefrontPage::KnowledgeBase,
            self::Store => StorefrontPage::Store,
        };
    }
}
