<?php

declare(strict_types=1);

namespace App\Deployment\ContentUpgrade\Texts;

use App\Core\Content\PostType;
use App\ThirdParty\ACF\PostTypes\PostTypeFAQ;

final class PageTexts
{
    private const string SEARCH_RESULT = '_wds_metadesc';

    /**
     * @return list<TextChange>
     */
    public static function changes(): array
    {
        return [
            ...self::pizzas(PostType::Page, ['homepage', 'over-ons', 'producten', 'menu', 'catering']),
            ...self::pizzas(PostType::KnowledgeBase, ['turkse-pizza-lahmacun', 'halal-eten-afhalen-alkmaar', 'online-bestellen-en-afhalen', 'catering-hoeveel-eten-per-persoon', 'vegetarisch-eten-afhalen-alkmaar']),
            TextChange::part(new PostMetaText(new KnownPost(PostTypeFAQ::$postTypeName, 'bieden-jullie-catering-aan'), 'answer'), 'izza\'s', 'izza’s'),
            ...self::fries(['wat-is-een-kapsalon', 'verschil-doner-shoarma-gyros', 'wat-is-kumpir', 'vegetarisch-eten-afhalen-alkmaar']),
            self::article('online-bestellen-en-afhalen', 'extra\'s', 'extra’s'),
            self::article('wat-is-een-kapsalon', 'kapsalon pizza topping', 'kapsalon pizzatopping'),
            self::article('wat-is-een-kapsalon', 'kipdöner box of kalfsdöner box', 'kipdönerbox of kalfsdönerbox'),
            self::article('verschil-doner-shoarma-gyros', 'döner mix', 'dönermix'),
            self::article('verschil-doner-shoarma-gyros', 'Mino mix schotel', 'Mino mixschotel'),
            self::article('verschil-doner-shoarma-gyros', 'adana kebab', 'Adana kebab'),
            self::article('turkse-pizza-lahmacun', 'döner mix', 'dönermix'),
            self::article('turkse-pizza-lahmacun', 'Turkse pizza kipdöner, kalfsdöner of dönermix, belegd', 'Turkse pizza kipdöner, <a href="/product/turkse-pizza-kalfsdoner/">kalfsdöner</a> of <a href="/product/turkse-pizza-doner-mix/">dönermix</a>, belegd'),
            self::article('vegetarisch-eten-afhalen-alkmaar', 'falafel schotel', 'falafelschotel'),
            self::article('vegetarisch-eten-afhalen-alkmaar', 'mix salade', 'mixsalade'),
            self::article('vegetarisch-eten-afhalen-alkmaar', '</strong>: de mixsalade en de Griekse salade', '</strong>: de <a href="/product/mix-salade/">mixsalade</a> en de Griekse salade'),
            self::article('wat-is-kumpir', 'Kumpir Pizza Topping', 'Kumpir pizzatopping'),
            self::article('wat-is-kumpir', 'Kumpir Vegetarisch', 'Kumpir vegetarisch'),
        ];
    }

    /**
     * @param list<string> $slugs
     * @return list<TextChange>
     */
    private static function pizzas(PostType $type, array $slugs): array
    {
        return array_merge(...array_map(
            static fn (string $slug): array => self::everywhere(TextChange::part(...), new KnownPost($type->value, $slug), 'izza\'s', 'izza’s'),
            $slugs,
        ));
    }

    /**
     * @param list<string> $slugs
     * @return list<TextChange>
     */
    private static function fries(array $slugs): array
    {
        return array_merge(...array_map(
            static fn (string $slug): array => self::everywhere(TextChange::word(...), new KnownPost(PostType::KnowledgeBase->value, $slug), 'friet', 'patat'),
            $slugs,
        ));
    }

    /**
     * @param \Closure(TextPlace, string, string): TextChange $change
     * @return list<TextChange>
     */
    private static function everywhere(\Closure $change, KnownPost $post, string $old, string $new): array
    {
        return [
            $change(new PostText($post, PostField::Content), $old, $new),
            $change(new PostText($post, PostField::Excerpt), $old, $new),
            $change(new PostMetaText($post, self::SEARCH_RESULT), $old, $new),
        ];
    }

    private static function article(string $slug, string $old, string $new): TextChange
    {
        return TextChange::part(new PostText(new KnownPost(PostType::KnowledgeBase->value, $slug), PostField::Content), $old, $new);
    }
}
