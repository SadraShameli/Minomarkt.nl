<?php

declare(strict_types=1);

namespace App\Core;

final class PrivateUsers implements Bootable
{
    private const string USER_ROUTES = '/wp/v2/users';

    private const string STAFF = 'edit_posts';

    private const int BEFORE_CANONICAL_REDIRECT = 9;

    public function boot(): void
    {
        add_filter('rest_endpoints', [$this, 'withoutUserRoutes']);
        add_action('template_redirect', [$this, 'hideAuthorPages'], self::BEFORE_CANONICAL_REDIRECT);
        add_filter('oembed_response_data', [$this, 'withoutAuthor']);
        add_filter('the_author', [$this, 'shopNameInFeed']);
        add_filter('wp_sitemaps_add_provider', [$this, 'withoutUserSitemap'], 10, 2);
    }

    /**
     * @param array<string, mixed> $endpoints
     * @return array<string, mixed>
     */
    public function withoutUserRoutes(array $endpoints): array
    {
        return current_user_can(self::STAFF)
            ? $endpoints
            : array_filter($endpoints, static fn (string $route): bool => !str_starts_with($route, self::USER_ROUTES), ARRAY_FILTER_USE_KEY);
    }

    public function hideAuthorPages(): void
    {
        global $wp_query;

        if (!is_author() || current_user_can(self::STAFF)) {
            return;
        }
        $wp_query->set_404();
        status_header(404);
        nocache_headers();
    }

    /**
     * @param array<string, mixed> $data
     * @return array<string, mixed>
     */
    public function withoutAuthor(array $data): array
    {
        return array_diff_key($data, ['author_name' => true, 'author_url' => true]);
    }

    public function shopNameInFeed(?string $author): ?string
    {
        return is_feed() ? (string) get_bloginfo('name') : $author;
    }

    public function withoutUserSitemap(mixed $provider, string $name): mixed
    {
        return $name === 'users' ? false : $provider;
    }
}
