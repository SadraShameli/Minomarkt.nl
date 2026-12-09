## Changelog

### 2.0.2
* Settings split across tabs to match ACF's own image/file fields: `preview_size`/`library`/
  `mime_types` stay on General; the six min/max width/height/size restrictions moved to a new
  `render_field_validation_settings()` method, which ACF auto-wires to the Validation tab.
  Previously all nine were dumped into General.
* Removed a dead `$this->l10n = array()` in the constructor -- identical to the base class's own
  default, so it did nothing.
* `render_field()` no longer re-derives the top/left values a second time for the hidden inputs;
  it reuses the `$top`/`$left` already read from `$value`.
* Removed two CSS rules that never matched anything this field renders: `.acf-focuspoint-image`
  and a bare `.focuspoint img` selector, both left over from upstream's old markup.

### 2.0.1
* `update_value()` and the admin picker now reject non-finite coordinates. `is_numeric(NAN)` is true
  and both `NAN < 0` and `NAN > 100` are false, so a `NAN` coordinate slipped through the 0-100 clamp
  and was stored verbatim, emitting `object-position: NAN%`.
* A non-numeric `min_width`/`min_height`/`max_width`/`max_height`/`min_size`/`max_size` field setting
  is now ignored instead of being cast to `0`, which rejected every image and made the field
  permanently unsaveable.
* The media uploader is only enqueued when ACF's `uploader` setting is `wp`, matching ACF's own image
  field. Users without `upload_files` are no longer served a hidden `wp_editor` they cannot use.
* The test scripts now refuse to run under a web SAPI. They are shipped inside the plugin directory,
  which is web-reachable, and `tests/bootstrap.php` defined `ABSPATH` unconditionally -- which
  defeated the `ABSPATH` guard in the field class when reached through them.

### 2.0.0
Fork. Upstream (ooksanen/acf-focuspoint) was archived 2025-03-21 with 1.2.0 as its final release.

* Field JS rebuilt on the ACF 6.x field API (`acf.registerFieldType` / `acf.Field.extend`). The old
  `acf.field.extend` build only initialised on the `ready` and `append` actions, so it never ran in
  ACF Blocks V3 -- which became the default for undeclared blocks on ACF 6.8.9 + WordPress 7.1,
  leaving the field visible but unresponsive. Registering a real field type makes ACF instantiate it
  for any injected DOM, so V2 and V3 both work.
* Events now bind to the field element instead of `document`, so the field survives being rendered in
  a different document (iframed editor canvas).
* Click coordinates are derived from `getBoundingClientRect()` + `clientX/clientY` instead of
  `offsetX/offsetY`, so a CSS-scaled canvas (zoom-out, device preview) no longer skews the point.
  Coordinates are clamped to 0-100.
* Exact top-left (0,0) is now storable; `update_value()` no longer treats a numeric `0` as empty and
  silently recentres it. Both-axes-empty still defaults to 50/50, and `0` still serialises as `"0"`.
* `validate_value()` evaluates `required` by truthiness instead of `=== 0`, so optional fields
  registered with a boolean or string `required` are saveable.
* `validate_value()` and `render_field()` guard `wp_get_attachment_image_src()` returning `false` and
  only call `filesize()` when a size restriction is set, removing spurious validation failures and
  PHP warnings for deleted, non-image or offloaded attachments.
* `render_field()` escapes all output.
* The WP media uploader is now enqueued from `render_field()` via ACF's own
  `acf_enqueue_uploader()` (what ACF's image field does) instead of an unconditional
  `wp_enqueue_media()` at page load. This covers AJAX-rendered block forms and options pages, where
  ACF defaults to `uploader => false` and `wp.media` would otherwise be undefined.
* Removed the guaranteed `TypeError` on `acf.fields.repeater` when multi-selecting more images than
  there are free repeater rows; repeater fan-out now mirrors ACF's own image field.
* Removed dead code: the ACF 4 `$(document).live()` branch, the `render_block_preview` registration
  (ACF keys that by block name, never field type), the unreachable `edit()` handler, and the implicit
  globals it leaked.
* Declared `$settings` on both classes (PHP 8.2+ dynamic property deprecation).
* Field category moved from the invalid `jquery` group to `content`.
* Ships unminified JS/CSS and enqueues those directly. The previous build enqueued `input.min.js`
  while `input.js` was the readable copy, so edits to the source had no effect.

### 1.2.0
* Added options for Library (All / Uploaded to post) as requested in https://github.com/ooksanen/acf-focuspoint/issues/9 and Allowed file types

### 1.1.8
* Bugfix (1.1.7 related)

### 1.1.7
* Fixed a bug where you couldn't select/upload image if previously selected image was deleted

### 1.1.6
* Fixed a bug where multiple FocusPoint images in a repeater saved same top/left values for all images

### 1.1.5
* Fixed saving coordinates when no image selected (https://github.com/ooksanen/acf-focuspoint/issues/8).
* Use minified versions of input.js and input.css

### 1.1.4
* Fixed Required field validation returning false even on non-required field (https://github.com/ooksanen/acf-focuspoint/issues/7).

### 1.1.3
* Fixed Required field validation (https://github.com/ooksanen/acf-focuspoint/issues/6). Note that validation doesn't work in Gutenberg at the moment. See https://github.com/AdvancedCustomFields/acf/issues/113 for more info.

### 1.1.2
* Fixed image select form visibility on initial load and other minor (mostly) CSS issues.

### 1.1.1
* Bug fix: https://github.com/ooksanen/acf-focuspoint/issues/5

### 1.1.0
* Almost complete rewrite of javascript to add proper support for Gutenberg blocks.

### 1.0.4
* Added simple(Classic Editor only?) validation for min/max width, height, and file size

### 1.0.3
* Fixed a bug that prevented deleting focuspoint image
* Started implementing min/max width, height, and file size for image file

### 1.0.2
* Moved focus point selection to new element on top of the image to allow for more fine grained selection even very close to current selection

### 1.0.1
* Remove ACF 4 files / support which was never implemented
* Fixed bug where values weren't saved when using field in ACF Block
* Fixed selector for image hover cursor
* Minor CSS tweaks

### 1.0
* Initial release
