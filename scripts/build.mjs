import { cp, mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import { chapters, donationPhoto, languages, name, portrait, school, siteUrl } from '../src/memorial.mjs';

const publicDir = new URL('../public/', import.meta.url);
const output = new URL('../dist/', import.meta.url);
const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
const escape = value => value.replace(/[&<>"]/g, character => entities[character]);
const urlFor = ({ path }) => path === '/' ? siteUrl : `${siteUrl}${path}`;
const framingLanguage = code => code === 'my' ? ' lang="en"' : '';
const editions = await Promise.all(languages.map(async language => {
  const source = new URL(`../src/locales/${language.code}.json`, import.meta.url);
  return { ...language, copy: JSON.parse(await readFile(source, 'utf8')) };
}));
const [defaultEdition] = editions;

function validateCopy(source, translation, key) {
  if (typeof source === 'string') {
    if (typeof translation !== 'string' || !translation.trim()) throw new Error(`Missing translation: ${key}`);
    return;
  }

  if (!translation || typeof translation !== 'object' || Array.isArray(source) !== Array.isArray(translation)
      || Object.keys(source).length !== Object.keys(translation).length) {
    throw new Error(`Translation keys do not match: ${key}`);
  }
  for (const [child, value] of Object.entries(source)) {
    if (!Object.hasOwn(translation, child)) throw new Error(`Missing translation: ${key}.${child}`);
    validateCopy(value, translation[child], `${key}.${child}`);
  }
}

for (const { code, copy } of editions) validateCopy(defaultEdition.copy, copy, code);

for (const photo of [portrait, donationPhoto].filter(Boolean)) {
  const { src, width, height, alt } = photo;
  const validPath = /^\/(?:[a-z\d_-]+\/)*[a-z\d_-]+\.(?:avif|jpe?g|png|webp)$/i.test(src);
  const hasTranslations = editions.every(({ code }) => typeof alt?.[code] === 'string' && alt[code].trim());
  if (!validPath || ![width, height].every(value => Number.isInteger(value) && value > 0) || !hasTranslations) {
    throw new Error('Each photograph needs a local path, pixel dimensions, and alt text in all languages.');
  }
  if (!(await stat(new URL(src.slice(1), publicDir))).isFile()) throw new Error(`No photograph found at ${src}.`);
}

const sharePhoto = portrait ?? donationPhoto;
const namedTerms = new RegExp(`${school}|${name}|Leg Swing \\(Air Walker\\)|Air Walker|Facebook|Website|Tazaungmon`, 'g');

function inline(text, locale) {
  return escape(text).replace(namedTerms, term => {
    const language = term === school ? 'my' : 'en';
    return language === locale ? term : `<span lang="${language}">${term}</span>`;
  });
}

function metadata(edition) {
  const { code, ogLocale, copy: { meta } } = edition;
  const url = urlFor(edition);
  return `<meta data-locale-meta name="description" content="${escape(meta.description)}">
  <link data-locale-meta rel="canonical" href="${url}">
  ${editions.map(language => `<link rel="alternate" hreflang="${language.code}" href="${urlFor(language)}">`).join('\n  ')}
  <link rel="alternate" hreflang="x-default" href="${siteUrl}">
  <meta property="og:type" content="website">
  <meta data-locale-meta property="og:title" content="${escape(meta.title)}">
  <meta data-locale-meta property="og:description" content="${escape(meta.description)}">
  <meta data-locale-meta property="og:url" content="${url}">
  <meta data-locale-meta property="og:locale" content="${ogLocale}">
  ${editions.filter(other => other !== edition).map(other => `<meta data-locale-meta property="og:locale:alternate" content="${other.ogLocale}">`).join('\n  ')}
  ${sharePhoto ? `<meta property="og:image" content="${siteUrl}${sharePhoto.src}">
  <meta property="og:image:width" content="${sharePhoto.width}">
  <meta property="og:image:height" content="${sharePhoto.height}">
  <meta data-locale-meta property="og:image:alt" content="${escape(sharePhoto.alt[code])}">` : ''}`;
}

function page(edition, { content, missing = false }) {
  const { code, copy } = edition;
  const pageTitle = missing ? errorTitle(edition) : copy.meta.title;
  return `<!doctype html>
<html lang="${code}" translate="no">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="theme-color" content="#fdfaf4">
  <meta name="google" content="notranslate">
  <meta name="googlebot" content="notranslate">
  <title>${escape(pageTitle)}</title>
  <link rel="icon" href="/forget_me_not.jpg" type="image/jpeg">
  <link rel="icon" href="/forget_me_not_rounded.svg" type="image/svg+xml" sizes="any">
  <link rel="stylesheet" href="/memorial.css">
  <script type="module" src="/languages.js"></script>
  ${missing ? '<meta name="robots" content="noindex">' : metadata(edition)}
</head>
<body id="top"${missing ? ' data-missing' : ''}>
  <a class="skip-link" href="#main">${escape(copy.ui.skip)}</a>
  <nav class="languages notranslate" aria-label="${escape(copy.ui.languages)}">
    <div class="language-options">
      ${editions.map(language => `<a href="${language.path}" lang="${language.code}" hreflang="${language.code}"${code === language.code ? ' aria-current="page"' : ''}>${language.label}</a>`).join('\n      ')}
    </div>
  </nav>
  ${content}
</body>
</html>
`;
}

function photograph(photo, code) {
  return photo ? `<img src="${photo.src}" width="${photo.width}" height="${photo.height}" alt="${escape(photo.alt[code])}" loading="lazy" decoding="async">` : '';
}

function storyChapter({ key, id, date: dateTime }, { code, copy }) {
  const { heading, date, paragraphs, status, address, items, after } = copy.sections[key];
  const paragraph = text => `<p class="story-paragraph">${inline(text, code)}</p>`;
  const lang = framingLanguage(code);
  const statusText = status && (lang ? `<span${lang}>${escape(status)}</span>` : escape(status));
  return `<section class="chapter" id="${id}" aria-labelledby="${id}-title">
        <h2 id="${id}-title"${lang}>${dateTime ? `<time datetime="${dateTime}">${escape(date)}</time> — ` : ''}${escape(heading)}</h2>
        ${status ? `<p class="chapter-note">${inline(school, code)} · ${statusText}
          <span class="chapter-address">${escape(address)}</span>
        </p>` : ''}
        ${paragraphs.map(paragraph).join('\n        ')}
        ${items ? `<ul class="story-list">${items.map(item => `<li>${inline(item, code)}</li>`).join('')}</ul>
        ${after.map(paragraph).join('\n        ')}` : ''}
        ${key === 'gift' ? photograph(donationPhoto, code) : ''}
      </section>`;
}

function memorial(edition) {
  const { code, copy: { opening, closing } } = edition;
  const lang = framingLanguage(code);
  return `<main id="main" class="notranslate" tabindex="-1">
    <article class="essay" aria-labelledby="memorial-title">
      <header class="opening">
        <h1 id="memorial-title"${lang}>${escape(opening.title)}</h1>
        <p class="subtitle"${lang}>${escape(opening.subtitle)}</p>
        <p class="dedication" lang="${code}">${escape(opening.dedication)}</p>
        ${photograph(portrait, code)}
      </header>
      ${chapters.map(chapter => storyChapter(chapter, edition)).join('\n      ')}
      <footer class="closing"${lang}>
        <p><strong>${escape(closing.thanks)}</strong></p>
        <p><em>${escape(closing.signoff)}</em></p>
        <div class="footer-credit">
          <p><strong>Developed with love by Nathan James</strong></p>
          <p><em>With love from her family.</em></p>
        </div>
      </footer>
    </article>
  </main>`;
}

const errorTitle = ({ copy }) => `${copy.ui.missing} | ${name}`;

function missingPage(edition) {
  const { code, path, copy: { opening, ui } } = edition;
  return `<main id="main" class="essay notranslate" tabindex="-1">
    <h1>${escape(ui.missing)}</h1>
    <p class="dedication" lang="${code}">${escape(opening.dedication)}</p>
    <p class="return-link"><a href="${path}">${escape(ui.return)}</a></p>
  </main>`;
}

const errorEditions = editions.map(edition => `<template data-error-locale="${edition.code}"
    data-title="${escape(errorTitle(edition))}" data-label="${escape(edition.copy.ui.languages)}" data-skip="${escape(edition.copy.ui.skip)}">
    ${missingPage(edition)}
  </template>`).join('\n  ');

const faviconSource = new URL('../src/images/forget_me_not.jpg', import.meta.url);
const faviconImage = await readFile(faviconSource, 'base64');
const roundedFavicon = `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64">
  <defs><clipPath id="corners"><rect width="64" height="64" rx="14"/></clipPath></defs>
  <image width="64" height="64" preserveAspectRatio="xMidYMid slice" clip-path="url(#corners)" href="data:image/jpeg;base64,${faviconImage}"/>
</svg>
`;

await mkdir(output, { recursive: true });
await cp(publicDir, output, { recursive: true });
await Promise.all([
  cp(faviconSource, new URL('forget_me_not.jpg', output)),
  writeFile(new URL('forget_me_not_rounded.svg', output), roundedFavicon),
  ...editions.map(edition => writeFile(new URL(edition.file, output), page(edition, { content: memorial(edition) }))),
  writeFile(new URL('404.html', output), page(defaultEdition, {
    missing: true,
    content: `${missingPage(defaultEdition)}\n  ${errorEditions}`,
  })),
]);
console.log('Built the memorial in Myanmar and English, with a localized 404 page.');
