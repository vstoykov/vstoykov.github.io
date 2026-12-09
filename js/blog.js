/*globals jQuery, window */
/*jslint plusplus: true, nomen: true, regexp: true, vars: true */

(function ($) {
    "use strict";

    function Blog (options) {
        this.options = options || {};
        this.apiUrl = this.options.apiUrl;
        this.entries = [];
        this.categories = [];
        this.currentCategory = null;
        this.page = 1;
        this.pageSize = this.options.pageSize || 10;
        this.requestToken = 0;
        this.$element = $(this.options.element);
        this.$pagination = $(this.options.pagination);
        this.$categoryNav = $(this.options.categoryNav);
        this.$title = $(this.options.title);
        this.listIndexTitle = this.$title.text();
        this.$breadcrumb = $(this.options.breadcrumb);
        this.$backButtons = $(this.options.backButtons);
        this.hashPrefix = this.options.hashPrefix || '#blog';
        this.$article = null;
        this.$categoryCard = this.options.categoryCard ? $(this.options.categoryCard) : null;
        if (this.$categoryCard) {
            this.$categoryCard.addClass('d-none');
        }
        $(document).on('show.bs.tab', 'a[data-bs-toggle="pill"]', function (e) {
            if (this.$categoryCard) {
                this.$categoryCard.toggleClass('d-none', $(e.target).attr('href') !== this.hashPrefix);
            }
        }.bind(this));
        this.setupHashListener();

        this.$backButtons.on('click', function (e) {
            this.listIndex();
            e.preventDefault();
        }.bind(this));

        this.$element.on('click', 'a[data-entry]', function (e) {
            var entry = this.entries.find(item => item.slug === $(e.currentTarget).data('entry'));
            if (entry) {
                this.showEntry(entry);
            }
            e.preventDefault();
        }.bind(this));

        this.$categoryNav.on('click', 'a[data-category]', function (e) {
            var category = this.categories.find(item => item.slug === $(e.currentTarget).data('category'));
            if (category) {
                this.showCategory(category);
            }
            e.preventDefault();
        }.bind(this));

        this.$pagination.on('click', 'a[data-page]', function (e) {
            this.showPage($(e.currentTarget).data('page'));
            e.preventDefault();
        }.bind(this));
    };

    Blog.prototype.renderSkeletonCard = function (textLines) {
        var lines = [];
        var i;
        for (i = 0; i < textLines; i++) {
            lines.push($('<div class="skeleton skeleton-text">'));
        }
        return $('<article class="card mb-4" aria-hidden="true">').append(
            $('<div class="card-body">').append(
                $('<div class="skeleton skeleton-title">'),
                lines
            ),
            $('<div class="card-footer text-muted">').append($('<div class="skeleton skeleton-footer mb-0">'))
        );
    };

    Blog.prototype.renderEntriesSkeleton = function () {
        var cards = [];
        var i;
        for (i = 0; i < 3; i++) {
            cards.push(this.renderSkeletonCard(3));
        }
        this.$element.html('').append(cards);
    };

    Blog.prototype.renderArticleSkeleton = function () {
        return this.renderSkeletonCard(6);
    };

    Blog.prototype.renderCategoriesSkeleton = function () {
        var items = [];
        var i;
        for (i = 0; i < 6; i++) {
            items.push($('<li class="list-group-item d-flex justify-content-between align-items-center" aria-hidden="true">').append(
                $('<div class="skeleton skeleton-text mb-0">'),
                $('<div class="skeleton skeleton-badge mb-0">')
            ));
        }
        this.$categoryNav.html($('<ul class="list-group list-group-flush">').append(items));
    };

    Blog.prototype.loadData = function () {
        this.renderEntriesSkeleton();
        this.renderCategoriesSkeleton();
        $.ajax({
            url: this.apiUrl + 'index.json',
            context: this,
            dataType: 'json',
        }).done(function (response) {
            this.entries = (response.data && response.data.entries) || [];
            this.categories = (response.data && response.data.categories) || [];
            this.renderCategories();
            this.renderEntries();
            this.handleHash();
        }).fail(function () {
            this.$element.html($('<div class="alert alert-danger" role="alert">').text('The blog could not be loaded.'));
        });
    };

    Blog.prototype.setupHashListener = function () {
        window.addEventListener('popstate', this.handleHash.bind(this));
    };

    Blog.prototype.handleHash = function () {
        var hash = window.location.hash;
        if (!hash || !hash.startsWith(this.hashPrefix)) {
            this.listIndex(false);
            return;
        }
        var page = 1;
        var queryIndex = hash.indexOf('?');
        if (queryIndex !== -1) {
            var params = new URLSearchParams(hash.substring(queryIndex + 1));
            page = Math.max(1, parseInt(params.get('page'), 10) || 1);
            hash = hash.substring(0, queryIndex);
        }
        var parts = hash.substring(this.hashPrefix.length + 1).split('/').filter(Boolean);
        if (parts.length >= 2) {
            var entry = this.entries.find(item => item.slug === parts[1] && item.category && item.category.slug === parts[0]);
            if (entry) {
                this.showEntry(entry, false);
                return;
            }
        }
        if (parts.length >= 1) {
            var category = this.categories.find(item => item.slug === parts[0]);
            if (category) {
                this.showCategory(category, false, page);
                return;
            }
        }
        this.listIndex(false, page);
    };

    Blog.prototype.pageUrl = function (page) {
        var url = this.hashPrefix;
        if (this.currentCategory) {
            url += '/' + this.currentCategory.slug;
        }
        if (page > 1) {
            url += '?page=' + page;
        }
        return url;
    };

    Blog.prototype.filteredEntries = function () {
        if (!this.currentCategory) {
            return this.entries;
        }
        return this.entries.filter(entry => entry.category && entry.category.slug === this.currentCategory.slug);
    };

    Blog.prototype.renderCategories = function () {
        var items = $.map(this.categories, function (category) {
            return $('<li class="list-group-item d-flex justify-content-between align-items-center">').append(
                $('<a>', {
                    'href': this.hashPrefix + '/' + category.slug,
                    'data-category': category.slug,
                }).text(category.title),
                $('<span class="badge text-bg-secondary rounded-pill">').text(category.entries_count)
            );
        }.bind(this));
        this.$categoryNav.html($('<ul class="list-group list-group-flush">').append(items));
    };

    Blog.prototype.renderEntries = function () {
        var entries = this.filteredEntries();
        var pages = Math.max(1, Math.ceil(entries.length / this.pageSize));
        if (this.page > pages) {
            this.page = pages;
        }
        if (this.page < 1) {
            this.page = 1;
        }
        var start = (this.page - 1) * this.pageSize;
        this.$element.html('').append($.map(entries.slice(start, start + this.pageSize), this.renderEntryCard.bind(this)));
        this.renderPagination(pages);
    };

    Blog.prototype.renderEntryCard = function (entry) {
        if (!entry.category) {
            return null;
        }
        var url = this.hashPrefix + '/' + entry.category.slug + '/' + entry.slug;
        var $card = $('<article class="card mb-4">').append(
            $('<div class="card-body">').append(
                $('<h2 class="card-title h4">').append(
                    $('<a>', {
                        'href': url,
                        'data-entry': entry.slug,
                    }).text(entry.title)
                ),
                entry.seo_description ? $('<p class="card-text">').text(entry.seo_description) : null
            ),
            $('<div class="card-footer text-muted">').append(
                'Posted on ' + this.formatDate(entry.created) + ' in ',
                $('<a>', {
                    'href': this.hashPrefix + '/' + entry.category.slug,
                    'data-category': entry.category.slug,
                }).text(entry.category.title)
            )
        );
        return $card;
    };

    Blog.prototype.renderPagination = function (pages) {
        if (pages <= 1) {
            this.$pagination.html('');
            return;
        }
        var items = [this.pageItem('\u2039', this.page - 1, this.page === 1)];
        var i;
        for (i = 1; i <= pages; i++) {
            items.push($('<li class="page-item' + (i === this.page ? ' active' : '') + '">').append(
                $('<a class="page-link">').attr('href', this.pageUrl(i)).attr('data-page', i).text(i)
            ));
        }
        items.push(this.pageItem('\u203a', this.page + 1, this.page === pages));
        this.$pagination.html($('<ul class="pagination justify-content-center">').append(items));
    };

    Blog.prototype.pageItem = function (label, page, disabled) {
        var $item = $('<li class="page-item' + (disabled ? ' disabled' : '') + '">');
        if (disabled) {
            $item.append($('<span class="page-link">').text(label));
        } else {
            $item.append($('<a class="page-link">').attr('href', this.pageUrl(page)).attr('data-page', page).text(label));
        }
        return $item;
    };

    Blog.prototype.showPage = function (page) {
        var pages = Math.max(1, Math.ceil(this.filteredEntries().length / this.pageSize));
        this.page = Math.min(Math.max(1, page), pages);
        this.renderEntries();
        window.history.pushState(null, null, this.pageUrl(this.page));
        window.scrollTo(0, 0);
    };

    Blog.prototype.getArticleElement = function () {
        if (!this.$article) {
            this.$article = $('<div class="blog-article">').hide().insertAfter(this.$element);
        }
        return this.$article;
    };

    Blog.prototype.renderArticle = function (entry) {
        return $('<article class="card mb-4">').append(
            $('<div class="card-body">').append(
                $('<h2 class="card-title">').text(entry.title),
                $('<div class="blog-entry-content">').html(entry.content)
            ),
            $('<div class="card-footer text-muted">').text(
                'Posted on ' + this.formatDate(entry.created) + ' in ' + (entry.category ? entry.category.title : '')
            )
        );
    };

    Blog.prototype.showArticle = function (entry) {
        var $el = this.getArticleElement();
        this.$element.hide();
        this.$pagination.hide();
        $el.html('').append(this.renderArticle(entry)).fadeIn('slow', function () {
            window.scrollTo(0, 0);
        });
        this.$title.text(entry.title);
        $('.breadcrumb-item.active', this.$breadcrumb).text(entry.title);
        this.$breadcrumb.css('visibility', 'visible');
        this.$backButtons.css('visibility', 'visible');
        window.scrollTo(0, 0);
    };

    Blog.prototype.hideArticle = function () {
        if (this.$article) {
            this.$article.hide();
        }
        this.$element.show();
        if (this.$pagination.children().length) {
            this.$pagination.show();
        }
    };

    Blog.prototype.showEntry = function (entry, updateHash) {
        var $el = this.getArticleElement();
        $el.html('').append(this.renderArticleSkeleton());
        $el.show();
        this.requestToken += 1;
        var token = this.requestToken;
        var self = this;
        $.ajax({
            url: this.apiUrl + entry.category.slug + '/' + entry.slug + '.json',
            dataType: 'json',
        }).done(function (response) {
            if (token !== self.requestToken) {
                return;
            }
            self.showArticle(response.data.entry);
        }).fail(function () {
            if (token !== self.requestToken) {
                return;
            }
            self.showArticle({
                title: entry.title,
                category: entry.category,
                created: entry.created,
                content: '<p>The article could not be loaded.</p>',
            });
        });
        this.$element.hide();
        this.$pagination.hide();
        this.$title.text(entry.title);
        $('.breadcrumb-item.active', this.$breadcrumb).text(entry.title);
        this.$breadcrumb.css('visibility', 'visible');
        this.$backButtons.css('visibility', 'visible');
        if (updateHash !== false) {
            window.history.pushState(null, null, this.hashPrefix + '/' + entry.category.slug + '/' + entry.slug);
        }
    };

    Blog.prototype.showCategory = function (category, updateHash, page) {
        this.currentCategory = category;
        this.page = page || 1;
        this.hideArticle();
        this.renderEntries();
        window.scrollTo(0, 0);
        this.$title.text(category.title);
        $('.breadcrumb-item.active', this.$breadcrumb).text(category.title);
        this.$breadcrumb.css('visibility', 'visible');
        this.$backButtons.css('visibility', 'visible');
        if (updateHash !== false) {
            window.history.pushState(null, null, this.hashPrefix + '/' + category.slug);
        }
    };

    Blog.prototype.listIndex = function (updateHash, page) {
        this.currentCategory = null;
        this.page = page || 1;
        this.hideArticle();
        this.renderEntries();
        this.$title.text(this.listIndexTitle);
        this.$breadcrumb.css('visibility', 'hidden');
        this.$backButtons.css('visibility', 'hidden');
        window.scrollTo(0, 0);
        if (updateHash !== false) {
            window.history.pushState(null, null, this.hashPrefix);
        }
    };

    Blog.prototype.formatDate = function (date) {
        var parsed = new Date(date);
        if (isNaN(parsed.getTime())) {
            return '';
        }
        return parsed.toLocaleDateString('en-US', {year: 'numeric', month: 'short', day: 'numeric'});
    };

    window.Blog = Blog;
})(jQuery);
