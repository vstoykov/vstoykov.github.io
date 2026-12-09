export const esc = (value) => {
  const div = document.createElement('div');
  div.textContent = value == null ? '' : value;
  return div.innerHTML.replaceAll('"', '&quot;');
};

export const el = (html) => {
  const template = document.createElement('template');
  template.innerHTML = html.trim();
  return template.content.firstElementChild;
};

export const fadeIn = (element) => {
  element.classList.remove('fade-in');
  void element.offsetWidth;
  element.classList.add('fade-in');
};
