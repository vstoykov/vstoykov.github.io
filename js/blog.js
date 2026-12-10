import { esc, el, fadeIn } from './utils.js';

export class Blog {
  constructor(options) {
    this.options = options || {};
    this.apiUrl = this.options.apiUrl;
    this.entries = [];
    this.categories = [];
    this.currentCategory = null;
    this.page = 1;
    this.pageSize = this.options.pageSize || 10;
    this.requestToken = 0;
    this.element = document.querySelector(this.options.element);
    this.pagination = document.querySelector(this.options.pagination);
    this.categoryNav = document.querySelector(this.options.categoryNav);
    this.title = document.querySelector(this.options.title);
    this.listIndexTitle = this.title.textContent;
    this.breadcrumb = document.querySelector(this.options.breadcrumb);
    this.backButtons = document.querySelectorAll(this.options.backButtons);
    this.hashPrefix = this.options.hashPrefix || '#blog';
    this.article = null;
    this.categoryCard = this.options.categoryCard ? document.querySelector(this.options.categoryCard) : null;
    if (this.categoryCard) {
      this.categoryCard.classList.add('d-none');
    }
    document.addEventListener('show.bs.tab', (e) => {
      if (this.categoryCard) {
        this.categoryCard.classList.toggle('d-none', e.target.getAttribute('href') !== this.hashPrefix);
      }
    });

    this.backButtons.forEach((button) => button.addEventListener('click', (e) => {
      e.preventDefault();
      this.listIndex();
    }));

    this.element.addEventListener('click', (e) => {
      const link = e.target.closest('a[data-entry]');
      if (!link) {
        return;
      }
      const entry = this.entries.find((item) => item.slug === link.dataset.entry);
      if (entry) {
        this.showEntry(entry);
      }
      e.preventDefault();
    });

    this.categoryNav.addEventListener('click', (e) => {
      const link = e.target.closest('a[data-category]');
      if (!link) {
        return;
      }
      const category = this.categories.find((item) => item.slug === link.dataset.category);
      if (category) {
        this.showCategory(category);
      }
      e.preventDefault();
    });

    this.pagination.addEventListener('click', (e) => {
      const link = e.target.closest('a[data-page]');
      if (!link) {
        return;
      }
      this.showPage(parseInt(link.dataset.page, 10));
      e.preventDefault();
    });
  }

  async loadData() {
    this.renderEntriesSkeleton();
    this.renderCategoriesSkeleton();
    try {
      const response = await fetch(this.apiUrl + 'index.json');
      if (!response.ok) {
        throw new Error(response.status);
      }
      const data = (await response.json()).data || {};
      this.entries = data.entries || [];
      this.categories = data.categories || [];
      this.renderCategories();
      this.renderEntries();
      this.handleHash();
    } catch {
      this.element.innerHTML = '<div class="alert alert-danger" role="alert">The blog could not be loaded.</div>';
    }
  }

  handleHash() {
    let hash = window.location.hash;
    if (!hash || !hash.startsWith(this.hashPrefix)) {
      this.listIndex(false);
      return;
    }
    let page = 1;
    const queryIndex = hash.indexOf('?');
    if (queryIndex !== -1) {
      const params = new URLSearchParams(hash.substring(queryIndex + 1));
      page = Math.max(1, parseInt(params.get('page'), 10) || 1);
      hash = hash.substring(0, queryIndex);
    }
    const parts = hash.substring(this.hashPrefix.length + 1).split('/').filter(Boolean);
    if (parts.length >= 2) {
      const entry = this.entries.find((item) => item.slug === parts[1] && item.category && item.category.slug === parts[0]);
      if (entry) {
        this.showEntry(entry, false);
        return;
      }
    }
    if (parts.length >= 1) {
      const category = this.categories.find((item) => item.slug === parts[0]);
      if (category) {
        this.showCategory(category, false, page);
        return;
      }
    }
    this.listIndex(false, page);
  }

  pageUrl(page) {
    let url = this.hashPrefix;
    if (this.currentCategory) {
      url += '/' + this.currentCategory.slug;
    }
    if (page > 1) {
      url += '?page=' + page;
    }
    return url;
  }

  filteredEntries() {
    if (!this.currentCategory) {
      return this.entries;
    }
    return this.entries.filter((entry) => entry.category && entry.category.slug === this.currentCategory.slug);
  }

  renderCategories() {
    const items = this.categories.map((category) => `
      <li class="list-group-item d-flex justify-content-between align-items-center">
        <a href="${this.hashPrefix}/${esc(category.slug)}" data-category="${esc(category.slug)}">${esc(category.title)}</a>
        <span class="badge text-bg-secondary rounded-pill">${esc(category.entries_count)}</span>
      </li>`).join('');
    this.categoryNav.innerHTML = `<ul class="list-group list-group-flush">${items}</ul>`;
  }

  renderEntries() {
    const entries = this.filteredEntries();
    const pages = Math.max(1, Math.ceil(entries.length / this.pageSize));
    this.page = Math.min(Math.max(1, this.page), pages);
    const start = (this.page - 1) * this.pageSize;
    this.element.innerHTML = entries.slice(start, start + this.pageSize).map((entry) => this.entryCardHtml(entry)).join('');
    this.renderPagination(pages);
  }

  entryCardHtml(entry) {
    if (!entry.category) {
      return '';
    }
    const url = `${this.hashPrefix}/${entry.category.slug}/${entry.slug}`;
    return `
      <article class="card mb-4">
        <div class="card-body">
          <h2 class="card-title h4"><a href="${url}" data-entry="${esc(entry.slug)}">${esc(entry.title)}</a></h2>
          ${entry.seo_description ? `<p class="card-text">${esc(entry.seo_description)}</p>` : ''}
        </div>
        <div class="card-footer text-muted">Posted on ${this.formatDate(entry.created)} in
          <a href="${this.hashPrefix}/${entry.category.slug}" data-category="${esc(entry.category.slug)}">${esc(entry.category.title)}</a>
        </div>
      </article>`;
  }

  renderPagination(pages) {
    if (pages <= 1) {
      this.pagination.innerHTML = '';
      return;
    }
    const items = [this.pageItem('\u2039', this.page - 1, this.page === 1)];
    for (let i = 1; i <= pages; i++) {
      items.push(`<li class="page-item${i === this.page ? ' active' : ''}">` +
        `<a class="page-link" href="${this.pageUrl(i)}" data-page="${i}">${i}</a></li>`);
    }
    items.push(this.pageItem('\u203a', this.page + 1, this.page === pages));
    this.pagination.innerHTML = `<ul class="pagination justify-content-center">${items.join('')}</ul>`;
  }

  pageItem(label, page, disabled) {
    return disabled
      ? `<li class="page-item disabled"><span class="page-link">${label}</span></li>`
      : `<li class="page-item"><a class="page-link" href="${this.pageUrl(page)}" data-page="${page}">${label}</a></li>`;
  }

  showPage(page) {
    const pages = Math.max(1, Math.ceil(this.filteredEntries().length / this.pageSize));
    this.page = Math.min(Math.max(1, page), pages);
    this.renderEntries();
    window.history.pushState(null, null, this.pageUrl(this.page));
    window.scrollTo(0, 0);
  }

  getArticleElement() {
    if (!this.article) {
      this.article = el('<div class="blog-article">');
      this.article.style.display = 'none';
      this.element.after(this.article);
    }
    return this.article;
  }

  skeletonCard(textLines) {
    const lines = Array.from({length: textLines}, () => '<div class="skeleton skeleton-text"></div>').join('');
    return el(`
      <article class="card mb-4" aria-hidden="true">
        <div class="card-body"><div class="skeleton skeleton-title"></div>${lines}</div>
        <div class="card-footer text-muted"><div class="skeleton skeleton-footer mb-0"></div></div>
      </article>`);
  }

  renderEntriesSkeleton() {
    this.element.innerHTML = '';
    for (let i = 0; i < 3; i++) {
      this.element.append(this.skeletonCard(3));
    }
  }

  renderCategoriesSkeleton() {
    const items = Array.from({length: 6}, () => `
      <li class="list-group-item d-flex justify-content-between align-items-center" aria-hidden="true">
        <div class="skeleton skeleton-text mb-0"></div>
        <div class="skeleton skeleton-badge mb-0"></div>
      </li>`).join('');
    this.categoryNav.innerHTML = `<ul class="list-group list-group-flush">${items}</ul>`;
  }

  articleHtml(entry) {
    return `
      <article class="card mb-4">
        <div class="card-body">
          <h2 class="card-title">${esc(entry.title)}</h2>
          <div class="blog-entry-content">${entry.content}</div>
        </div>
        <div class="card-footer text-muted">Posted on ${this.formatDate(entry.created)} in ${entry.category ? esc(entry.category.title) : ''}</div>
      </article>`;
  }

  showArticle(entry) {
    const articleElement = this.getArticleElement();
    this.element.style.display = 'none';
    this.pagination.style.display = 'none';
    articleElement.innerHTML = this.articleHtml(entry);
    articleElement.style.display = '';
    fadeIn(articleElement);
    this.title.textContent = entry.title;
    this.breadcrumb.querySelector('.breadcrumb-item.active').textContent = entry.title;
    this.breadcrumb.style.visibility = 'visible';
    this.backButtons.forEach((button) => (button.style.visibility = 'visible'));
    window.scrollTo(0, 0);
  }

  hideArticle() {
    if (this.article) {
      this.article.style.display = 'none';
    }
    this.element.style.display = '';
    if (this.pagination.children.length) {
      this.pagination.style.display = '';
    }
  }

  showEntry(entry, updateHash) {
    const articleElement = this.getArticleElement();
    articleElement.innerHTML = '';
    articleElement.append(this.skeletonCard(6));
    articleElement.style.display = '';
    this.requestToken += 1;
    const token = this.requestToken;
    fetch(`${this.apiUrl}${entry.category.slug}/${entry.slug}.json`)
      .then((response) => {
        if (!response.ok) {
          throw new Error(response.status);
        }
        return response.json();
      })
      .then((response) => {
        if (token === this.requestToken) {
          this.showArticle(response.data.entry);
        }
      })
      .catch(() => {
        if (token !== this.requestToken) {
          return;
        }
        this.showArticle({
          title: entry.title,
          category: entry.category,
          created: entry.created,
          content: '<p>The article could not be loaded.</p>',
        });
      });
    this.element.style.display = 'none';
    this.pagination.style.display = 'none';
    this.title.textContent = entry.title;
    this.breadcrumb.querySelector('.breadcrumb-item.active').textContent = entry.title;
    this.breadcrumb.style.visibility = 'visible';
    this.backButtons.forEach((button) => (button.style.visibility = 'visible'));
    if (updateHash !== false) {
      window.history.pushState(null, null, `${this.hashPrefix}/${entry.category.slug}/${entry.slug}`);
    }
  }

  showCategory(category, updateHash, page) {
    this.currentCategory = category;
    this.page = page || 1;
    this.hideArticle();
    this.renderEntries();
    window.scrollTo(0, 0);
    this.title.textContent = category.title;
    this.breadcrumb.querySelector('.breadcrumb-item.active').textContent = category.title;
    this.breadcrumb.style.visibility = 'visible';
    this.backButtons.forEach((button) => (button.style.visibility = 'visible'));
    if (updateHash !== false) {
      window.history.pushState(null, null, `${this.hashPrefix}/${category.slug}`);
    }
  }

  listIndex(updateHash, page) {
    this.currentCategory = null;
    this.page = page || 1;
    this.hideArticle();
    this.renderEntries();
    this.title.textContent = this.listIndexTitle;
    this.breadcrumb.style.visibility = 'hidden';
    this.backButtons.forEach((button) => (button.style.visibility = 'hidden'));
    window.scrollTo(0, 0);
    if (updateHash !== false) {
      window.history.pushState(null, null, this.hashPrefix);
    }
  }

  formatDate(date) {
    const parsed = new Date(date);
    return Number.isNaN(parsed.getTime())
      ? ''
      : parsed.toLocaleDateString('en-US', {year: 'numeric', month: 'short', day: 'numeric'});
  }
}
