<?php

declare(strict_types=1);

namespace App\ThirdParty\Bundle;

use App\Core\Cache\CacheGroup;
use App\Core\Cache\StampedCache;
use App\Core\Content\PostStatus;
use App\Core\Content\PostType;
use App\Helpers\HtmlText;
use App\ThirdParty\ACF\PostTypes\PostTypeBundle;
use App\ThirdParty\Woo\ProductOptions\ProductOptions;
use Timber\Image;
use Timber\Timber;

final readonly class Bundle
{
    public const POST_TYPE = PostType::Bundle->value;

    private const string SENTENCE_END = '/(?<=[.!?])\s+/u';

    /**
     * @param array<int, BundleItem> $items
     */
    public function __construct(
        public int $id,
        public string $title,
        public ?int $imageId,
        public string $subtitle,
        public string $description,
        public array $items,
        public BundlePriceMode $priceMode,
        public float $priceValue,
    ) {
    }

    public static function find(int $id): ?self
    {
        return BundleMemory::find($id, static fn (): ?self => self::read($id));
    }

    private static function read(int $id): ?self
    {
        $post = get_post($id);
        if (!$post instanceof \WP_Post || $post->post_type !== self::POST_TYPE || $post->post_status !== PostStatus::Publish->value) {
            return null;
        }

        return self::fromPost($post);
    }

    /**
     * @return list<self>
     */
    public static function published(): array
    {
        return BundleMemory::published(static fn (): array => StampedCache::open(CacheGroup::Bundle, DAY_IN_SECONDS)->remember('published_v2', self::readPublished(...)));
    }

    /**
     * @return list<self>
     */
    private static function readPublished(): array
    {
        $ids = get_posts([
            'post_type' => self::POST_TYPE,
            'posts_per_page' => -1,
            'post_status' => PostStatus::Publish->value,
            'orderby' => 'menu_order',
            'order' => 'ASC',
            'fields' => 'ids',
        ]);

        $bundles = [];
        foreach ($ids as $id) {
            $bundle = self::find((int) $id);
            if ($bundle !== null) {
                $bundles[] = $bundle;
            }
        }

        return $bundles;
    }

    /**
     * @return array<int, self>
     */
    public static function containingProduct(int $productId): array
    {
        return StampedCache::open(CacheGroup::Bundle, DAY_IN_SECONDS)
            ->remember('by_product_v2_' . $productId, static fn () => self::computeContainingProduct($productId));
    }

    /**
     * @return array<int, self>
     */
    private static function computeContainingProduct(int $productId): array
    {
        $ids = get_posts([
            'post_type' => self::POST_TYPE,
            'posts_per_page' => -1,
            'post_status' => PostStatus::Publish->value,
            'fields' => 'ids',
        ]);

        $bundles = [];
        foreach ($ids as $id) {
            $bundle = self::find((int) $id);
            if ($bundle === null) {
                continue;
            }
            foreach ($bundle->items as $item) {
                if ($item->productId === $productId) {
                    $bundles[] = $bundle;
                    break;
                }
            }
        }

        return $bundles;
    }

    public static function fromPost(\WP_Post $post): self
    {
        $rawItems = get_field('bundle_items', $post->ID);
        $items = [];
        if (is_array($rawItems)) {
            foreach ($rawItems as $row) {
                if (!is_array($row)) {
                    continue;
                }
                $productId = (int) ($row['product'] ?? 0);
                if ($productId <= 0) {
                    continue;
                }
                $items[] = new BundleItem($productId, max(1, (int) ($row['quantity'] ?? 1)));
            }
        }

        $thumbnailId = (int) get_post_thumbnail_id($post->ID);

        return new self(
            id: $post->ID,
            title: $post->post_title,
            imageId: $thumbnailId > 0 ? $thumbnailId : null,
            subtitle: (string) get_field('subtitle', $post->ID),
            description: (string) get_field('description', $post->ID),
            items: $items,
            priceMode: BundlePriceMode::fromValue((string) (get_field('price_mode', $post->ID) ?: 'sum')),
            priceValue: (float) get_field('price_value', $post->ID),
        );
    }

    public function occasion(): string
    {
        $sentences = preg_split(self::SENTENCE_END, HtmlText::plain($this->description), 2);

        return $sentences[1] ?? '';
    }

    public function squareImageId(): ?int
    {
        $square = (int) get_field(PostTypeBundle::SQUARE_IMAGE, $this->id);

        return $square > 0 ? $square : $this->imageId;
    }

    public function squareImage(): ?Image
    {
        $imageId = $this->squareImageId();

        return $imageId !== null ? Timber::get_image($imageId) : null;
    }

    public function baseTotal(): float
    {
        $total = 0.0;
        foreach ($this->items as $item) {
            $product = wc_get_product($item->productId);
            if ($product instanceof \WC_Product) {
                $total += (float) $product->get_price() * $item->quantity;
            }
        }

        return $total;
    }

    public function bundlePrice(): float
    {
        return $this->priceOn($this->baseTotal());
    }

    public function priceOn(float $baseTotal): float
    {
        return $this->priceMode->apply($baseTotal, $this->priceValue);
    }

    public function savings(): float
    {
        return $this->savingsOn($this->baseTotal());
    }

    public function savingsOn(float $baseTotal): float
    {
        return max(0.0, $baseTotal - $this->priceOn($baseTotal));
    }

    public function isAvailable(): bool
    {
        return array_all($this->items, static fn (BundleItem $item): bool => $item->isAvailable());
    }

    public function requiresConfiguration(): bool
    {
        return $this->itemsNeedingOptions() !== [];
    }

    /**
     * @return array<int, BundleItem>
     */
    public function itemsNeedingOptions(): array
    {
        $registry = ProductOptions::registry();
        $needing = [];
        foreach ($this->items as $index => $item) {
            foreach ($registry->getForProduct($item->productId) as $group) {
                if ($group->isRequired) {
                    $needing[$index] = $item;
                    break;
                }
            }
        }

        return $needing;
    }
}
