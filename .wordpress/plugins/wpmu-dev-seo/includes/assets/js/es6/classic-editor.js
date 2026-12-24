import Post from './post';
import wp from 'wp';
import _ from '_';
import $ from 'jQuery';
import ConfigValues from './config-values';
import getTaxonomyTermIds from './taxonomy-term-ids';
import { EventTarget } from 'event-target-shim';

class ClassicEditor extends EventTarget {
	constructor() {
		super();

		this.debouncedChangeCallback = null;
		this.autosaveHandler = null;
		this.loadHandler = null;
		this.tinymceChangeCallback = null;

		this.init();
	}

	init() {
		this.debouncedChangeCallback = this.get_debounced_change_callback();
		this.autosaveHandler = () => this.dispatch_autosave_event();
		this.loadHandler = () => this.hook_tinymce_change_listener();

		$(document)
			.on(
				'input',
				'input#title,textarea#content,textarea#excerpt',
				this.debouncedChangeCallback
			)
			.on('after-autosave.smartcrawl', this.autosaveHandler);

		$(window).on('load', this.loadHandler);
	}

	destroy() {
		// Clean up jQuery event handlers
		if (this.debouncedChangeCallback) {
			$(document).off(
				'input',
				'input#title,textarea#content,textarea#excerpt',
				this.debouncedChangeCallback
			);
			this.debouncedChangeCallback = null;
		}

		if (this.autosaveHandler) {
			$(document).off('after-autosave.smartcrawl', this.autosaveHandler);
			this.autosaveHandler = null;
		}

		if (this.loadHandler) {
			$(window).off('load', this.loadHandler);
			this.loadHandler = null;
		}

		// Clean up TinyMCE listener if it exists
		if (this.tinymceChangeCallback) {
			let editor = typeof tinymce !== 'undefined' && tinymce.get('content');
			if (editor) {
				editor.off('change', this.tinymceChangeCallback);
			}
			this.tinymceChangeCallback = null;
		}
	}

	/**
	 * @returns {Post}
	 */
	get_data() {
		let data = wp.autosave.getPostData(),
			post = new Post();

		post = post
			.set_id(data.post_id)
			.set_type(data.post_type)
			.set_author_id(data.post_author)
			.set_title(data.post_title)
			.set_content(data.content)
			.set_excerpt(data.excerpt)
			.set_slug(data.post_name)
			.set_date(new Date())
			.set_modified(new Date())
			.set_permalink(ConfigValues.get('post_url', 'metabox'));

		if ('post' === data.post_type) {
			const tags = $('#tax-input-post_tag').val();

			post
				.set_category_ids(
					data.catslist ? data.catslist.split(',') : []
				)
				.set_tag_ids(tags ? tags.split(',') : []);
		} else {
			this.get_taxonomies().forEach((taxonomy) => {
				const terms = getTaxonomyTermIds(taxonomy, data);

				if (terms.length) {
					post.set_taxonomy_terms(taxonomy, terms);
				}
			});
		}

		return post;
	}

	get_taxonomies() {
		return ConfigValues.get('taxonomies', 'metabox') || [];
	}

	dispatch_content_change_event() {
		this.dispatchEvent(new Event('content-change'));
	}

	hook_tinymce_change_listener() {
		let editor = typeof tinymce !== 'undefined' && tinymce.get('content');
		if (editor) {
			this.tinymceChangeCallback = this.get_debounced_change_callback();
			editor.on('change', this.tinymceChangeCallback);
		}
	}

	get_debounced_change_callback() {
		return _.debounce(() => this.dispatch_content_change_event(), 2000);
	}

	dispatch_autosave_event() {
		this.dispatchEvent(new Event('autosave'));
	}

	/**
	 * When the classic editor is active, and we trigger an autosave programmatically,
	 * the heartbeat API is used for the autosave.
	 *
	 * To provide a seamless experience, this method temporarily removes our usual handler
	 * and hooks a handler to the heartbeat event.
	 */
	autosave() {
		let handle_heartbeat = () => {
			this.dispatch_autosave_event();

			// Re-hook our regular autosave handler
			$(document).on('after-autosave.smartcrawl', () =>
				this.dispatch_autosave_event()
			);
		};

		// We are already hooked to autosave so let's disable our regular autosave handler momentarily to avoid multiple calls ...
		$(document).off('after-autosave.smartcrawl');
		// hook a new handler to heartbeat-tick.autosave
		$(document).one('heartbeat-tick.autosave', handle_heartbeat);

		// Save any changes pending in the editor to the textarea
		this.trigger_tinymce_save();
		// Actually trigger the autosave
		wp.autosave.server.triggerSave();
	}

	trigger_tinymce_save() {
		let editorSync = (tinyMCE || {}).triggerSave;
		if (editorSync) {
			editorSync();
		}
	}

	is_post_dirty() {
		return wp.autosave.server.postChanged();
	}
}

export default ClassicEditor;
