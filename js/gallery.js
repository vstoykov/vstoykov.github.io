import { esc, el, fadeIn } from './utils.js';

class Gallery {
  constructor(data) {
    this.index = data.index;
    this.slug = data.slug;
    this.url = data.url;
    this.title = data.title;
    this.element = null;
    this.id = 'gallery-' + this.slug;
    this.pictures = data.pictures.map((name) => ({
      src: this.url + name,
      title: name.replace(/[_\-]/g, ' ').split('.')[0],
      thumb: {
        src: this.url + 'thumbs/' + name
      }
    }));
  }

  getThumbnailUrl() {
    return this.pictures.length ? this.pictures[0].thumb.src : '';
  }

  getElement() {
    if (!this.element) {
      this.element = el(this.renderHtml());
      this.element.style.display = 'none';
      this.index.element.after(this.element);
      new VenoBox({selector: '#' + CSS.escape(this.id) + ' a[data-gall]'});
    }
    return this.element;
  }

  renderHtml() {
    return `<div class="card-columns" id="${esc(this.id)}">${this.pictures.map((picture) => this.pictureHtml(picture)).join('')}</div>`;
  }

  pictureHtml(picture) {
    return `
      <figure>
        <a class="card img-fluid" href="${esc(picture.src)}" title="${esc(picture.title)}" data-gall="${esc(this.slug)}">
          <img src="${esc(picture.thumb.src)}" alt="${esc(picture.title)}" class="card-img-top">
        </a>
      </figure>`;
  }
}

export class Galleries {
  constructor(options) {
    this.options = options || {};
    this.items = [];
    this.element = document.querySelector(this.options.element);
    this.title = document.querySelector(this.options.title);
    this.listIndexTitle = this.title.textContent;
    this.breadcrumb = document.querySelector(this.options.breadcrumb);
    this.backButtons = document.querySelectorAll(this.options.backButtons);
    this.hashPrefix = this.options.hashPrefix || '#gallery';

    this.backButtons.forEach((button) => button.addEventListener('click', (e) => {
      e.preventDefault();
      this.listIndex();
    }));

    this.element.addEventListener('click', (e) => {
      const link = e.target.closest('a[data-gallery]');
      if (!link) {
        return;
      }
      const gallery = this.items.find((item) => item.slug === link.dataset.gallery);
      if (gallery) {
        this.showGallery(gallery);
      }
      e.preventDefault();
    });
  }

  async loadData() {
    try {
      const response = await fetch(this.options.index);
      if (!response.ok) {
        throw new Error(response.status);
      }
      const data = await response.json();
      this.items = Object.keys(data).map((slug) => new Gallery({
        index: this,
        slug: slug,
        url: this.options.url + slug + '/',
        title: data[slug].title,
        pictures: data[slug].pictures
      }));
      this.render();
      this.handleHash();
    } catch {
      this.element.innerHTML = '<div class="alert alert-danger" role="alert">The gallery could not be loaded.</div>';
    }
  }

  handleHash() {
    const hash = window.location.hash;
    if (!hash || !hash.startsWith(this.hashPrefix)) {
      this.listIndex(false);
      return;
    }

    if (hash.startsWith(this.hashPrefix + '/')) {
      const slug = hash.substring(this.hashPrefix.length + 1);
      const gallery = this.items.find((item) => item.slug === slug);
      if (gallery) {
        this.showGallery(gallery, false);
        return;
      }
    }
    this.listIndex(false);
  }

  render() {
    this.element.innerHTML = this.items.map((gallery) => this.galleryCardHtml(gallery)).join('');
  }

  galleryCardHtml(gallery) {
    const url = `${this.hashPrefix}/${gallery.slug}`;
    const thumb = gallery.pictures.length
      ? `<img src="${esc(gallery.getThumbnailUrl())}" class="card-img-top" alt="">`
      : '';
    return `
      <div class="card">
        <a href="${url}" data-gallery="${esc(gallery.slug)}">${thumb}</a>
        <div class="card-body text-center">
          <a href="${url}" class="h4" data-gallery="${esc(gallery.slug)}">${esc(gallery.title)}</a>
        </div>
      </div>`;
  }

  showGallery(gallery, updateHash) {
    const galleryElement = gallery.getElement();
    this.element.style.display = 'none';
    galleryElement.style.display = '';
    fadeIn(galleryElement);
    window.scrollTo(0, 0);
    this.title.textContent = gallery.title;
    this.breadcrumb.querySelector('.breadcrumb-item.active').textContent = gallery.title;
    this.breadcrumb.style.visibility = 'visible';
    this.backButtons.forEach((button) => (button.style.visibility = 'visible'));
    if (updateHash !== false) {
      window.history.pushState(null, null, `${this.hashPrefix}/${gallery.slug}`);
    }
  }

  listIndex(updateHash) {
    this.items.forEach((item) => {
      if (item.element) {
        item.element.style.display = 'none';
      }
    });
    this.element.style.display = '';
    fadeIn(this.element);
    window.scrollTo(0, 0);
    this.title.textContent = this.listIndexTitle;
    this.breadcrumb.style.visibility = 'hidden';
    this.backButtons.forEach((button) => (button.style.visibility = 'hidden'));
    if (updateHash !== false) {
      window.history.pushState(null, null, this.hashPrefix);
    }
  }
}
