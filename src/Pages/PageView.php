<?php

declare(strict_types=1);

namespace App\Pages;

use App\Core\StorefrontPage;

enum PageView: string
{
    case About = 'about';
    case Cart = 'cart';
    case Catering = 'catering';
    case Contact = 'contact';
    case KnowledgeBase = 'knowledge-base';
    case Menu = 'menu';
    case MenuBoard = 'menu-board';
    case Store = 'store';
    case Welcome = 'welcome';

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
            self::Cart => CartPageContext::build($blocks, $page),
            self::Catering => CateringContext::build($blocks, $page),
            self::Contact => ContactContext::build($blocks, $page),
            self::KnowledgeBase => KnowledgeBaseContext::build($blocks, $page),
            self::Menu => MenuContext::build($blocks, $page),
            self::MenuBoard => MenuBoardContext::build($blocks, $page),
            self::Store => StoreContext::build($blocks, $page),
            self::Welcome => WelcomeContext::build($blocks, $page),
        };
    }

    private function page(): StorefrontPage
    {
        return match ($this) {
            self::About => StorefrontPage::About,
            self::Cart => StorefrontPage::Cart,
            self::Catering => StorefrontPage::Catering,
            self::Contact => StorefrontPage::Contact,
            self::KnowledgeBase => StorefrontPage::KnowledgeBase,
            self::Menu => StorefrontPage::Menu,
            self::MenuBoard => StorefrontPage::Display,
            self::Store => StorefrontPage::Store,
            self::Welcome => StorefrontPage::Welcome,
        };
    }
}
