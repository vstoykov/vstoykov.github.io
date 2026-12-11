import { Blog } from './blog.js';
import { Galleries } from './gallery.js';

const galleries = new Galleries({
  apiUrl: 'https://associated-wendye-vstoykov-1ab75c6b.koyeb.app/gallery/',
  element: '#galleries_list',
  title: '#gallery_title',
  backButtons: '.backToGalleries',
  breadcrumb: 'nav[aria-label=breadcrumb]',
  hashPrefix: '#gallery'
});
galleries.loadData();

const blog = new Blog({
  apiUrl: 'https://associated-wendye-vstoykov-1ab75c6b.koyeb.app/blog/',
  element: '#blog_entries',
  pagination: '#blog_pagination',
  categoryNav: '#blog_categories',
  categoryCard: '#blog_categories_card',
  title: '#blog_title',
  backButtons: '.backToBlog',
  breadcrumb: 'nav[aria-label="blog breadcrumb"]',
  hashPrefix: '#blog'
});
blog.loadData();

const tabs = new Map();

function navigateToTab(hash) {
  const baseHash = hash.split(/[/?]/)[0];
  const tab = tabs.get(baseHash) || tabs.get(hash);
  if (tab) {
    tab.show();
    window.scrollTo(0, 0);
  }
  if (hash === '#home') {
    window.history.replaceState(null, null, window.location.pathname);
  }
}

document.querySelectorAll('[data-bs-toggle="pill"][href^="#"]').forEach((tabLink) => {
  const href = tabLink.getAttribute('href');
  tabs.set(href, new bootstrap.Tab(tabLink));

  tabLink.addEventListener('shown.bs.tab', () => window.scrollTo(0, 0));

  tabLink.addEventListener('click', (event) => {
    event.preventDefault();
    const navbarCollapse = document.getElementById('navbarResponsive');
    if (navbarCollapse.classList.contains('show')) {
      bootstrap.Collapse.getOrCreateInstance(navbarCollapse).hide();
    }
    window.history.pushState(null, null, href === '#home' ? window.location.pathname : href);
    navigateToTab(href);
    if (href === '#blog') {
      blog.listIndex(false);
    }
    if (href === '#gallery') {
      galleries.listIndex(false);
    }
  });
});

const initialHash = window.location.hash;
if (initialHash) {
  navigateToTab(initialHash);
}

window.addEventListener('popstate', () => {
  const hash = window.location.hash || '#home';
  navigateToTab(hash);
  blog.handleHash();
  galleries.handleHash();
});
