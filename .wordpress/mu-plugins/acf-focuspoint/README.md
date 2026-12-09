# ACF: FocusPoint

Adds a `focuspoint` field type to [Advanced Custom Fields](https://www.advancedcustomfields.com/)
Pro. It behaves like ACF's image field, but once an image is selected you click the preview to set a
focal point. The value is stored as `{ id, top, left }`, with `top`/`left` as percentages from the
top/left edge — ready to drop straight into an `object-position` declaration.

This is a **fork**. Upstream ([ooksanen/acf-focuspoint](https://github.com/ooksanen/acf-focuspoint))
was archived on 2025-03-21 with `1.2.0` (released 2021-07-13) as its final version, and it does not
work on current WordPress + ACF. See [Why this fork exists](#why-this-fork-exists).

## Requirements

- ACF **Pro** 6.x (the field JS uses `acf.registerFieldType`, added in ACF 5.7)
- PHP 7.4+
- WordPress 6.x or 7.x

## Usage

```php
acf_add_local_field( array(
    'key'          => 'field_hero_image',
    'name'         => 'hero_image',
    'type'         => 'focuspoint',
    'label'        => 'Hero image',
    'preview_size' => 'large',   // image size used for the click target
    'library'      => 'all',     // 'all' | 'uploadedTo'
    'mime_types'   => '',        // comma separated, blank for all
) );
```

Reading the value:

```php
$focal = get_field( 'hero_image' );
// array( 'id' => 1234, 'top' => 42.5, 'left' => 60 )

printf(
    '<img src="%s" style="object-position: %s%% %s%%" alt="">',
    esc_url( wp_get_attachment_image_url( $focal['id'], 'large' ) ),
    esc_attr( $focal['left'] ),
    esc_attr( $focal['top'] )
);
```

Note the argument order: CSS `object-position` is **horizontal first**, so `left` comes before `top`.

### Value shape

| | |
|---|---|
| `id` | Attachment ID (numeric) |
| `top` | Percentage from the top edge, `0`–`100`, up to 2 decimals |
| `left` | Percentage from the left edge, `0`–`100`, up to 2 decimals |

- A field with no image selected stores `false`, so `if ( $focal )` is a valid guard.
- If an image is selected but no point was ever clicked, both axes default to `50`.
- `0` is a legitimate value and is stored as the string `"0"`. **`empty()` is therefore not a safe
  guard** for a coordinate — use `is_numeric()`. A `left` of `0` means the left edge, not "unset".

### Known limitations

- **`0` is not `empty()`.** A coordinate of `0` means the top or left edge. Guard coordinates with
  `is_numeric()`, never `empty()` — `empty('0')` is `true`, so an `empty()` guard silently drops a
  corner focal point and falls back to the browser default of `50% 50%`.
- **Users without the `upload_files` capability cannot set an image.** ACF forces its `uploader`
  setting to `basic` for those users and its own image field degrades to a plain file input; this
  field renders only the media-library button, and the media modal will come back empty for them.
  Same as upstream — this fork does not add a basic-uploader path.
- **Multi-selecting images into a repeater fills the empty rows in document order**, not in the order
  you picked them. This mirrors ACF's own image field behaviour.

### Installing over an existing copy

The plugin directory name is part of how WordPress identifies an active plugin: `active_plugins`
stores `<directory>/acf-focuspoint.php`. If an existing install lives in a differently named
directory (e.g. `acf-focuspoint-master`), **renaming that directory silently deactivates the
plugin** — every `focuspoint` field then renders as ACF's "unknown field type" and, on a multisite
where it is network-activated, across every subsite at once.

So either keep the existing directory name and replace its contents, or rename the directory *and*
reactivate the plugin afterwards.

## Why this fork exists

Upstream's field JS was written against the pre-5.7 ACF API (`acf.field.extend`) and registered
nothing with ACF's field system — `acf.fields` is an object that nothing in ACF 6.x reads. It only
initialised through its own `acf.add_action('ready append', …)` hook.

That was survivable until two changes landed:

1. **WordPress 7.1** made the block editor canvas iframed unconditionally (`useShouldIframe` was
   removed; `editor.js` now passes `shouldIframe: true`). In WP 7.0 iframing was content-dependent,
   and in ≤ 6.9 a single `apiVersion < 3` block on the page was enough to prevent it.
2. **ACF 6.8.9** started defaulting blocks that don't declare a version to `acf_block_version` 3 on
   WordPress 7.1+ (`pro/blocks.php`). ACF Blocks V3 injects the field form as fresh HTML and signals
   only the `remount` action; `doAction("append", …)` is fired only by the legacy V2 component.

Since upstream subscribed to `ready` and `append` only, `initialize()` never ran, the click handler
was never bound, and the field rendered but did nothing.

Registering a real field type fixes this structurally rather than by adding another action name:
`acf.getFields()` → `getField()` → `acf.newField()` instantiates the registered model for any DOM it
finds, so V2 and V3 both initialise. Events also bind to the field's own element instead of
`document`, so the field keeps working if it is ever rendered inside a different document.

`changelog.md` lists the other bugs fixed along the way.

## Tests

No build step and no browser needed — the field JS ships unminified and is loaded directly.

```sh
php tests/ValueTest.php          # stored-value contract and validation
php tests/RenderTest.php         # renders the field markup for edge cases
node tests/coordinates.test.cjs  # click-to-percentage maths
```

`tests/bootstrap.php` stubs the handful of WordPress and ACF functions the field touches, so the
tests run without a WordPress install.

## Credits

Original plugin by [Oskari Oksanen](https://oskarioksanen.fi).
GPLv2 or later, same as upstream.
