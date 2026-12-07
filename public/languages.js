const root = document.documentElement;
const navigation = document.querySelector('.languages');
const links = [...navigation.querySelectorAll('a')];
const skipLink = document.querySelector('.skip-link');
const missing = document.body.hasAttribute('data-missing');
const storageKey = 'memorial-language';
let request;

function preferredLanguageLink() {
  try {
    const language = localStorage.getItem(storageKey);
    const link = links.find(item => item.lang === language);
    if (language && !link) localStorage.removeItem(storageKey);
    return link;
  } catch {
    return null;
  }
}

function rememberLanguage(language) {
  try {
    localStorage.setItem(storageKey, language);
  } catch {
    // Language links still work when storage is disabled.
  }
}

function readingPosition() {
  const sections = [...document.querySelectorAll('.chapter, .closing, .fitness-section')];
  const section = sections.reverse().find(element => element.getBoundingClientRect().top <= 0);
  if (!section) return { y: window.scrollY };

  const { top, height } = section.getBoundingClientRect();
  return { selector: section.id ? `#${section.id}` : '.closing', progress: Math.min(1, -top / height) };
}

function restorePosition(position, hash) {
  if (hash) {
    const target = [...document.querySelectorAll('[id]')].find(element => `#${element.id}` === hash);
    if (target) {
      target.scrollIntoView();
      return;
    }
  }

  const section = position.selector && document.querySelector(position.selector);
  const box = section?.getBoundingClientRect();
  const y = box ? window.scrollY + box.top + box.height * position.progress : position.y ?? 0;
  window.scrollTo(0, y);
}

function updateView(language, view, title, label, skip) {
  root.lang = language;
  document.title = title;
  document.querySelector('main').replaceWith(view);
  navigation.setAttribute('aria-label', label);
  skipLink.textContent = skip;
  for (const link of links) {
    if (link.lang === language) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
}

async function changeLanguage(link, historyMode) {
  request?.abort();
  if (!link || link.lang === root.lang) return;

  const destination = new URL(window.location.href);
  if (missing) destination.searchParams.set('lang', link.lang);
  else destination.pathname = link.pathname;

  if (missing) {
    const template = document.querySelector(`template[data-error-locale="${link.lang}"]`);
    const { title, label, skip } = template.dataset;
    updateView(link.lang, template.content.firstElementChild.cloneNode(true), title, label, skip);
    if (historyMode) history[historyMode](null, '', destination);
    return;
  }

  const controller = new AbortController();
  request = controller;
  try {
    const response = await fetch(link.href, { signal: controller.signal });
    if (!response.ok) throw new Error('Unable to load language');
    const documentText = await response.text();
    if (controller.signal.aborted) return;

    const next = new DOMParser().parseFromString(documentText, 'text/html');
    const view = next.querySelector('main');
    const nextNavigation = next.querySelector('.languages');
    const nextSkipLink = next.querySelector('.skip-link');
    if (!view || !nextNavigation || !nextSkipLink || next.documentElement.lang !== link.lang) {
      throw new Error('Invalid language edition');
    }

    const position = readingPosition();
    updateView(link.lang, view, next.title, nextNavigation.getAttribute('aria-label'), nextSkipLink.textContent);
    document.querySelectorAll('[data-locale-meta]').forEach(node => node.remove());
    document.head.append(...next.querySelectorAll('[data-locale-meta]'));
    if (historyMode) history[historyMode](null, '', destination);
    // Bring a fresh deep link into view while keeping an active reader's place on later switches.
    restorePosition(position, historyMode === 'replaceState' ? destination.hash : '');
  } catch {
    if (controller.signal.aborted) return;
    if (historyMode === 'replaceState') window.location.replace(destination);
    else window.location.assign(destination);
  }
}

navigation.addEventListener('click', event => {
  const link = event.target.closest('a');
  if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

  event.preventDefault();
  rememberLanguage(link.lang);
  changeLanguage(link, 'pushState');
});

window.addEventListener('popstate', () => {
  const url = new URL(window.location.href);
  const path = url.pathname.replace(/\/$/, '') || '/';
  const link = missing
    ? links.find(item => item.lang === url.searchParams.get('lang')) ?? links[0]
    : links.find(item => item.pathname === path);
  changeLanguage(link);
});

const currentUrl = new URL(window.location.href);
if (missing || document.body.hasAttribute('data-default-edition')) {
  const explicit = missing && currentUrl.searchParams.get('lang');
  const link = links.find(item => item.lang === explicit) ?? preferredLanguageLink();
  changeLanguage(link, 'replaceState');
}
