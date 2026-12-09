(function ($) {
    var FocusPointField = acf.Field.extend({
        type: 'focuspoint',

        events: {
            'click a[data-name="add"]': 'onClickAdd',
            'click a[data-name="remove"]': 'onClickRemove',
            'click .focuspoint-selection-layer': 'onClickLayer'
        },

        $control: function () {
            return this.$('.acf-focuspoint');
        },

        $input: function () {
            return this.$('[data-name="acf-focuspoint-img-id"]');
        },

        $top: function () {
            return this.$('[data-name="acf-focuspoint-top"]');
        },

        $left: function () {
            return this.$('[data-name="acf-focuspoint-left"]');
        },

        $image: function () {
            return this.$('[data-name="acf-focuspoint-img"]');
        },

        $picker: function () {
            return this.$('.focal-point-picker');
        },

        $frame: function () {
            return this.$('.focuspoint-image');
        },

        initialize: function () {
            this.renderPicker();
        },

        coordinate: function (raw) {
            var number = parseFloat(raw);

            if (isNaN(number)) {
                return null;
            }

            number = Math.round((number + Number.EPSILON) * 100) / 100;

            return Math.min(100, Math.max(0, number));
        },

        renderPicker: function () {
            var top = this.coordinate(this.$top().val());
            var left = this.coordinate(this.$left().val());

            this.$picker().css({
                top: (null === top ? 50 : top) + '%',
                left: (null === left ? 50 : left) + '%'
            });
        },

        validateAttachment: function (attachment) {
            if (attachment && attachment.attributes) {
                attachment = attachment.attributes;
            }

            attachment = acf.parseArgs(attachment, {
                id: 0,
                url: '',
                alt: ''
            });

            var size = acf.isget(attachment, 'sizes', this.get('preview_size'));

            if (size) {
                attachment.url = size.url;
            }

            return attachment;
        },

        render: function (attachment) {
            var image = this.validateAttachment(attachment);

            if (!image.id) {
                this.clear();

                return;
            }

            acf.val(this.$input(), String(image.id));
            this.$image().attr({ src: image.url, alt: image.alt });
            this.$frame().removeClass('no-image').addClass('has-image');
            this.$control().addClass('active has-value');
            this.renderPicker();
        },

        clear: function () {
            acf.val(this.$input(), '');
            acf.val(this.$top(), '');
            acf.val(this.$left(), '');
            this.$image().attr({ src: '', alt: '' });
            this.$frame().removeClass('has-image').addClass('no-image');
            this.$control().removeClass('active has-value');
            this.renderPicker();
        },

        onClickLayer: function (e, $el) {
            var rect = $el[0].getBoundingClientRect();

            if (!rect.width || !rect.height) {
                return;
            }

            var left = this.coordinate((e.clientX - rect.left) / rect.width * 100);
            var top = this.coordinate((e.clientY - rect.top) / rect.height * 100);

            if (null === left || null === top) {
                return;
            }

            acf.val(this.$left(), String(left));
            acf.val(this.$top(), String(top));
            this.renderPicker();
        },

        onClickAdd: function (e) {
            e.preventDefault();
            this.selectAttachment();
        },

        onClickRemove: function (e) {
            e.preventDefault();
            this.clear();
        },

        nextEmptySibling: function (parent) {
            var fields = acf.getFields({ key: this.get('key'), parent: parent.$el });

            for (var i = 0; i < fields.length; i++) {
                if (!fields[i].val()) {
                    return fields[i];
                }
            }

            return false;
        },

        append: function (attachment, parent) {
            var field = this.nextEmptySibling(parent);

            if (!field) {
                parent.$('.acf-button:last').trigger('click');
                field = this.nextEmptySibling(parent);
            }

            if (field) {
                field.render(attachment);
            }
        },

        selectAttachment: function () {
            var parent = this.parent();
            var multiple = parent && 'repeater' === parent.get('type');

            acf.newMediaPopup({
                mode: 'select',
                type: 'image',
                title: acf.__('Select Image'),
                field: this.get('key'),
                multiple: multiple,
                library: this.get('library'),
                allowedTypes: this.get('mime_types'),
                select: $.proxy(function (attachment, i) {
                    if (i > 0) {
                        this.append(attachment, parent);

                        return;
                    }

                    this.render(attachment);
                }, this)
            });
        }
    });

    acf.registerFieldType(FocusPointField);
})(jQuery);
