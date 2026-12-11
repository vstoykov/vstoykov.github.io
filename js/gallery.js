import { esc, el, fadeIn } from './utils.js';

class Gallery {
  constructor(galleries, data) {
    this.galleries = galleries;
    this.slug = data.slug;
    this.title = data.title;
    this.cover = data.cover || '';
    this.element = null;
    this.id = 'gallery-' + this.slug;
    this.pictures = null;
    this.rendered = false;
  }

  getThumbnailUrl() {
    return this.cover;
  }

  async load() {
    if (this.pictures) {
      return;
    }
    const response = await fetch(this.galleries.apiUrl + this.slug + '.json');
    if (!response.ok) {
      throw new Error(response.status);
    }
    this.pictures = ((await response.json()).data || {}).pictures || [];
  }

  getElement() {
    if (!this.element) {
      this.element = el(`<div class="card-columns" id="${esc(this.id)}">`);
      this.element.style.display = 'none';
      this.galleries.element.after(this.element);
    }
    return this.element;
  }

  render() {
    this.element.innerHTML = this.pictures.map((picture) => this.pictureHtml(picture)).join('');
    new VenoBox({selector: '#' + CSS.escape(this.id) + ' a[data-gall]'});
    this.rendered = true;
  }

  pictureHtml(picture) {
    return `
      <figure>
        <a class="card img-fluid" href="${esc(picture.image)}" title="${esc(picture.title)}" data-gall="${esc(this.slug)}">
          <img src="${esc(picture.thumb)}" alt="${esc(picture.title)}" class="card-img-top shadow-sm">
        </a>
      </figure>`;
  }
}

export class Galleries {
  constructor(options) {
    this.options = options || {};
    this.apiUrl = this.options.apiUrl;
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
      const response = await fetch(this.apiUrl + 'index.json');
      if (!response.ok) {
        throw new Error(response.status);
      }
      const data = (await response.json()).data || [];
      this.items = data.map((item) => new Gallery(this, item));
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
    return `
      <figure class="text-center">
        <a href="${url}" data-gallery="${esc(gallery.slug)}">
          <img src="${esc(gallery.getThumbnailUrl())}" class="img-fluid rounded shadow-sm" alt="">
        </a>
        <figcaption class="mt-2">
          <a href="${url}" class="h5" data-gallery="${esc(gallery.slug)}">${esc(gallery.title)}</a>
        </figcaption>
      </figure>`;
  }

  showGallery(gallery, updateHash) {
    const galleryElement = gallery.getElement();
    if (!gallery.rendered) {
      this.renderGallerySkeleton(galleryElement);
    }
    this.element.style.display = 'none';
    galleryElement.style.display = '';
    this.title.textContent = gallery.title;
    this.breadcrumb.querySelector('.breadcrumb-item.active').textContent = gallery.title;
    this.breadcrumb.style.visibility = 'visible';
    this.backButtons.forEach((button) => (button.style.visibility = 'visible'));
    if (updateHash !== false) {
      window.history.pushState(null, null, `${this.hashPrefix}/${gallery.slug}`);
    }
    gallery.load()
      .then(() => {
        if (!gallery.rendered) {
          gallery.render();
        }
        fadeIn(galleryElement);
      })
      .catch(() => {
        galleryElement.innerHTML = '<div class="alert alert-danger" role="alert">The gallery could not be loaded.</div>';
      });
    window.scrollTo(0, 0);
  }

  renderGallerySkeleton(galleryElement) {
    galleryElement.innerHTML = Array.from({length: 6}, () =>
      '<figure aria-hidden="true"><div class="skeleton" style="height: 14rem"></div></figure>').join('');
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
