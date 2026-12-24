<?php

declare(strict_types=1);

if (PHP_SAPI !== 'cli' || !defined('WP_CLI') || !WP_CLI) {
    throw new RuntimeException('This check requires WP-CLI.');
}

final readonly class ContentCheck
{
    private const string BLOCK = 'acf/block-';

    /** @var array<string, string> */
    private const array PAGES = [
        'store_page' => 'winkel',
        'about_page' => 'over-ons',
        'contact_page' => 'contact',
        'catering_page' => 'catering',
        'menu_page' => 'menu',
        'knowledge_base_page' => 'kennisbank',
        'cookie_policy_page' => 'cookiebeleid',
        'wp_page_for_privacy_policy' => 'privacybeleid',
    ];

    /** @var list<string> */
    private const array CHOSEN_TODAY = ['menu_page', 'knowledge_base_page'];

    /** @var list<string> */
    private const array CATEGORIES = [
        'speciale-pizza-s', 'klassieke-pizza-s', 'vegetarische-pizza-s', 'kip-pizza-s', 'vlees-pizza-s', 'barbecue-pizza-s', 'tonijn-pizza-s',
        'kapsalon', 'schotels', 'wraps-en-broodjes', 'burgers-en-snacks', 'turkse-pizza-s', 'kumpir', 'calzone', 'salades', 'drinken', 'nagerechten',
    ];

    /** @var list<string> */
    private const array PHOTOS = ['home-shop', 'home-catering', 'store-groceries', 'store-butcher', 'contact-questions', 'catering-questions'];

    /** @var array<string, array{string, string}> */
    private const array PHOTO_FIELDS = [
        'store_page' => ['split-icon', '/^_icons_\d+_photo$/'],
        'contact_page' => ['accordion', '/^_image$/'],
        'catering_page' => ['accordion', '/^_image$/'],
    ];

    /**
     * @return array<string, list<string>>
     */
    public function problems(): array
    {
        $done = $this->option('mino_content_upgrades');
        $steps = [
            'page-settings' => $this->pages(...),
            'category-settings' => $this->categories(...),
            'homepage' => fn (): array => [...$this->homepage(), ...$this->photos()],
            'catering' => fn (): array => $this->blocks('catering_page', ['form']),
            'menu' => fn (): array => $this->blocks('menu_page', ['shop-hero', 'split-content']),
            'packages' => $this->package(...),
        ];
        $waiting = array_diff_key($steps, array_flip(is_array($done) ? array_filter($done, is_string(...)) : []));

        return array_map(static fn (Closure $check): array => $check(), $waiting);
    }

    /**
     * @return list<string>
     */
    private function pages(): array
    {
        $problems = [];
        foreach (self::PAGES as $setting => $path) {
            if ($this->page($setting) === null) {
                $problems[] = sprintf('De pagina /%s/ ontbreekt of is niet gepubliceerd.', $path);
            }
        }

        return $problems;
    }

    /**
     * @return list<string>
     */
    private function categories(): array
    {
        global $wpdb;
        $found = $wpdb->get_col("SELECT t.slug FROM {$wpdb->terms} t JOIN {$wpdb->term_taxonomy} x USING (term_id) WHERE x.taxonomy = 'product_cat'");

        return array_map(
            static fn (string $slug): string => sprintf('De categorie met het adres %s ontbreekt.', $slug),
            array_values(array_diff(self::CATEGORIES, $found)),
        );
    }

    /**
     * @return list<string>
     */
    private function homepage(): array
    {
        $parts = array_values(array_filter($this->content($this->published((int) $this->option('page_on_front'))), static fn (array $block): bool => $block['blockName'] === self::BLOCK . 'split-content'));
        $aboutCatering = array_filter($parts, static function (array $block): bool {
            $link = $block['attrs']['data']['button_link'] ?? null;

            return is_array($link) && trim((string) wp_parse_url((string) ($link['url'] ?? ''), PHP_URL_PATH), '/') === self::PAGES['catering_page'];
        });

        return array_values(array_filter([
            $aboutCatering === [] ? 'De homepage mist het blok Split Content met een knop naar /catering/.' : '',
            count($parts) === count($aboutCatering) ? 'De homepage mist het blok Split Content over de winkel.' : '',
        ]));
    }

    /**
     * @return list<string>
     */
    private function photos(): array
    {
        $filled = $this->option('mino_page_photos');
        $missing = array_filter(self::PHOTOS, static function (string $spot) use ($filled): bool {
            $id = is_array($filled) ? (int) ($filled[$spot]['photo'] ?? 0) : 0;

            return $id === 0 || get_post_type($id) !== 'attachment';
        });

        return $missing === [] ? $this->droppedPhotos() : [sprintf('Deze foto\'s zijn nog niet ingevuld: %s. Draai eerst fotos-invullen.php.', implode(', ', $missing))];
    }

    /**
     * @return list<string>
     */
    private function droppedPhotos(): array
    {
        $problems = [];
        foreach (self::PHOTO_FIELDS as $setting => [$name, $field]) {
            $page = $this->page($setting);
            $isFilled = array_any($this->content($page), static function (array $block) use ($name, $field): bool {
                $data = $block['attrs']['data'] ?? null;

                return $block['blockName'] === self::BLOCK . $name && is_array($data) && preg_grep($field, array_keys($data)) !== [];
            });
            if ($page !== null && !$isFilled) {
                $problems[] = sprintf('De pagina "%s" is na het invullen van de foto\'s bewerkt en mist nu het fotoveld. Draai fotos-invullen.php nog een keer.', $page->post_title);
            }
        }

        return $problems;
    }

    /**
     * @param list<string> $names
     * @return list<string>
     */
    private function blocks(string $setting, array $names): array
    {
        $page = $this->page($setting);
        if ($page === null) {
            return [];
        }

        $found = array_map(static fn (array $block): string => is_array($block['attrs']['data'] ?? null) ? (string) $block['blockName'] : '', $this->content($page));

        return array_values(array_map(
            static fn (string $name): string => sprintf('De pagina "%s" mist het blok %s.', $page->post_title, $name),
            array_filter($names, static fn (string $name): bool => !in_array(self::BLOCK . $name, $found, true)),
        ));
    }

    /**
     * @return list<string>
     */
    private function package(): array
    {
        global $wpdb;
        $found = $wpdb->get_var("SELECT ID FROM {$wpdb->posts} WHERE post_type = 'mino_bundle' AND post_name = 'gezinspakket' AND post_status = 'publish'");

        return $found === null ? ['Het pakket /pakketten/gezinspakket/ ontbreekt of is niet gepubliceerd.'] : [];
    }

    private function page(string $setting): ?WP_Post
    {
        $chosen = in_array($setting, self::CHOSEN_TODAY, true) ? (int) $this->option('options_' . $setting) : 0;

        return $this->published($chosen > 0 ? $chosen : (int) (get_page_by_path(self::PAGES[$setting])->ID ?? 0));
    }

    private function published(int $id): ?WP_Post
    {
        $page = $id > 0 ? get_post($id) : null;

        return $page instanceof WP_Post && $page->post_type === 'page' && $page->post_status === 'publish' ? $page : null;
    }

    /**
     * @return list<array<string, mixed>>
     */
    private function content(?WP_Post $page): array
    {
        return $page === null ? [] : array_values(parse_blocks($page->post_content));
    }

    private function option(string $name): mixed
    {
        global $wpdb;

        return maybe_unserialize($wpdb->get_var($wpdb->prepare("SELECT option_value FROM {$wpdb->options} WHERE option_name = %s", $name)));
    }
}

$problems = (new ContentCheck())->problems();
if ($problems === []) {
    WP_CLI::success('De eenmalige wijziging is al gedaan; er is niets te controleren.');

    return;
}

$found = array_merge(...array_values($problems));
array_map(WP_CLI::warning(...), $found);
if ($found !== []) {
    WP_CLI::error('De release kan nog niet. Er is niets gewijzigd.');
}

WP_CLI::success('Alles is er; de release kan.');
