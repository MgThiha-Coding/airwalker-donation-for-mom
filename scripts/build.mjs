import { cp, mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import { chapters, donationAlbum, languages, name, portrait, school, schoolMap, siteUrl } from '../src/memorial.mjs';

const publicDir = new URL('../public/', import.meta.url);
const sourceDir = new URL('../src/', import.meta.url);
const output = new URL('../dist/', import.meta.url);
const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
const escape = value => value.replace(/[&<>"]/g, character => entities[character]);
const analyticsMarkup = vercelAnalyticsMarkup();
const urlFor = ({ path }) => path === '/' ? siteUrl : `${siteUrl}${path}`;
const framingLanguage = code => code === 'my' ? ' lang="en"' : '';
const editions = await Promise.all(languages.map(async language => {
  const source = new URL(`../src/locales/${language.code}.json`, import.meta.url);
  return { ...language, copy: JSON.parse(await readFile(source, 'utf8')) };
}));
const [defaultEdition] = editions;
const fitnessEditions = editions.map(edition => ({ ...edition, homePath: edition.path, ...edition.fitness }));
const fitnessHero = {
  src: '/fitness/outdoor-air-walker.jpg',
  width: 1120,
  height: 1680,
  alt: Object.fromEntries(editions.map(({ code, copy }) => [code, copy.fitness.heroAlt])),
};
const fitnessGuide = {
  src: '/fitness/using-an-air-walker.jpg',
  width: 820,
  height: 1230,
  alt: Object.fromEntries(editions.map(({ code, copy }) => [code, copy.fitness.guideAlt])),
};
const fitnessSources = [
  'https://journals.plos.org/plosone/article?id=10.1371/journal.pone.0196507',
  'https://pubmed.ncbi.nlm.nih.gov/34886234/',
  'https://www.cdc.gov/physical-activity-basics/health-benefits/adults.html',
  'https://www.cdc.gov/physical-activity-basics/measuring/index.html',
  'https://www.mayoclinic.org/diseases-conditions/arthritis/in-depth/arthritis/art-20047971',
];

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

for (const photo of [portrait, ...donationAlbum, fitnessHero, fitnessGuide].filter(Boolean)) {
  const { src, width, height, alt } = photo;
  const validPath = /^\/(?:[a-z\d_-]+\/)*[a-z\d_-]+\.(?:avif|jpe?g|png|webp)$/i.test(src);
  const hasTranslations = editions.every(({ code }) => typeof alt?.[code] === 'string' && alt[code].trim());
  if (!validPath || ![width, height].every(value => Number.isInteger(value) && value > 0) || !hasTranslations) {
    throw new Error('Each photograph needs a local path, pixel dimensions, and alt text in all languages.');
  }
  const directory = donationAlbum.includes(photo) ? sourceDir : publicDir;
  if (!(await stat(new URL(src.slice(1), directory))).isFile()) throw new Error(`No photograph found at ${src}.`);
}

const sharePhoto = portrait ?? donationAlbum[0];
const namedTerms = new RegExp(`${school}|${name}|Leg Swing \\(Air Walker\\)|Air Walker|Facebook|Website|Tazaungmon`, 'g');

function inline(text, locale) {
  return escape(text).replace(namedTerms, term => {
    const language = term === school ? 'my' : 'en';
    return language === locale ? term : `<span lang="${language}">${term}</span>`;
  });
}

function metadata(edition, variants, meta, photo) {
  const { code, ogLocale } = edition;
  const url = urlFor(edition);
  return `<meta data-locale-meta name="description" content="${escape(meta.description)}">
  <link data-locale-meta rel="canonical" href="${url}">
  ${variants.map(language => `<link rel="alternate" hreflang="${language.code}" href="${urlFor(language)}">`).join('\n  ')}
  <link rel="alternate" hreflang="x-default" href="${urlFor(variants[0])}">
  <meta property="og:type" content="website">
  <meta data-locale-meta property="og:title" content="${escape(meta.title)}">
  <meta data-locale-meta property="og:description" content="${escape(meta.description)}">
  <meta data-locale-meta property="og:url" content="${url}">
  <meta data-locale-meta property="og:locale" content="${ogLocale}">
  ${variants.filter(other => other !== edition).map(other => `<meta data-locale-meta property="og:locale:alternate" content="${other.ogLocale}">`).join('\n  ')}
  ${photo ? `<meta property="og:image" content="${siteUrl}${photo.src}">
  <meta property="og:image:width" content="${photo.width}">
  <meta property="og:image:height" content="${photo.height}">
  <meta data-locale-meta property="og:image:alt" content="${escape(photo.alt[code])}">` : ''}`;
}

function vercelAnalyticsMarkup() {
  const { VERCEL, VERCEL_OBSERVABILITY_CLIENT_CONFIG } = process.env;
  if (VERCEL !== '1' && !VERCEL_OBSERVABILITY_CLIENT_CONFIG) return '';

  let analytics;
  try {
    analytics = JSON.parse(VERCEL_OBSERVABILITY_CLIENT_CONFIG ?? '{}')?.analytics;
  } catch {
    // Use the standard endpoint when the build config cannot be read.
  }
  const scriptSrc = analytics?.scriptSrc || '/_vercel/insights/script.js';
  const viewEndpoint = analytics?.viewEndpoint ? ` data-view-endpoint="${escape(analytics.viewEndpoint)}"` : '';
  const eventEndpoint = analytics?.eventEndpoint ? ` data-event-endpoint="${escape(analytics.eventEndpoint)}"` : '';
  return `<script>
    window.va = window.va || function () { (window.vaq = window.vaq || []).push(arguments); };
  </script>
  <script defer src="${escape(scriptSrc)}"${viewEndpoint}${eventEndpoint}></script>`;
}

function page(edition, { content, fitness = false, missing = false }) {
  const { code, copy } = edition;
  const variants = fitness ? fitnessEditions : editions;
  const meta = fitness ? copy.fitness.meta : copy.meta;
  const pageTitle = missing ? errorTitle(edition) : meta.title;
  return `<!doctype html>
<html lang="${code}" translate="no">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <meta name="theme-color" content="${fitness ? '#090a0b' : '#fdfaf4'}">
  <meta name="google" content="notranslate">
  <meta name="googlebot" content="notranslate">
  <title>${escape(pageTitle)}</title>
  <link rel="icon" href="/forget_me_not.jpg" type="image/jpeg">
  <link rel="icon" href="/forget_me_not_rounded.svg" type="image/svg+xml" sizes="any">
  <link rel="stylesheet" href="/memorial.css">
  ${fitness ? '<link rel="stylesheet" href="/fitness.css">' : ''}
  ${analyticsMarkup}
  <script type="module" src="/languages.js"></script>
  ${!missing && !fitness && donationAlbum.length ? '<script type="module" src="/album.js"></script>' : ''}
  ${missing ? '<meta name="robots" content="noindex">' : metadata(edition, variants, meta, fitness ? fitnessHero : sharePhoto)}
</head>
<body id="top"${missing ? ' data-missing' : ''}${fitness ? ' data-fitness' : ''}${code === defaultEdition.code ? ' data-default-edition' : ''}>
  <a class="skip-link" href="#main">${escape(copy.ui.skip)}</a>
  <nav class="languages notranslate" aria-label="${escape(copy.ui.languages)}">
    <div class="language-options">
      ${variants.map(language => `<a href="${language.path}" lang="${language.code}" hreflang="${language.code}"${code === language.code ? ' aria-current="page"' : ''}>${language.label}</a>`).join('\n      ')}
    </div>
  </nav>
  ${content}
</body>
</html>
`;
}

function photograph(photo, code, eager = false) {
  return photo ? `<img src="${photo.src}" width="${photo.width}" height="${photo.height}" alt="${escape(photo.alt[code])}" ${eager ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async">` : '';
}

function mobilePageNav({ path, homePath = path, fitness, copy }) {
  return `<nav class="mobile-page-nav" aria-label="${escape(copy.ui.pageNavigation)}">
      <a href="${homePath}" lang="en"${path === homePath ? ' aria-current="page"' : ''}>
        <span class="mobile-nav-home" aria-hidden="true"></span> Home
      </a>
      <a href="${fitness.path}" lang="en"${path === fitness.path ? ' aria-current="page"' : ''}>
        <span class="mobile-nav-activity" aria-hidden="true"></span> Air Walker Benefit
      </a>
    </nav>`;
}

function albumGallery({ heading, hint, close }, code) {
  const photos = donationAlbum.map(photo => `<li><a href="${photo.src}">${photograph(photo, code)}</a></li>`);
  return `<section class="donation-album" id="album-proof" aria-labelledby="album-proof-title">
          <h3 id="album-proof-title">${escape(heading)}</h3>
          <p class="album-hint">${escape(hint)}</p>
          <ul class="album-photos" role="list">
            ${photos.join('\n            ')}
          </ul>
          <dialog class="album-viewer" aria-labelledby="album-proof-title">
            <form method="dialog"><button type="submit" autofocus>${escape(close)}</button></form>
          </dialog>
        </section>`;
}

function storyChapter({ key, id, date: dateTime }, { code, copy, fitness }) {
  const { heading, date, paragraphs, status, address, items, after, album } = copy.sections[key];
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
        ${album && donationAlbum.length ? albumGallery(album, code) : ''}
        ${key === 'gift' ? `<p class="fitness-entry"><a href="${fitness.path}">${inline(copy.fitness.entryLink, code)} <span aria-hidden="true">→</span></a></p>` : ''}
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
          <p><strong>Developed with love by Min Thiha Aung</strong></p>
          <p><em>With love from her family.</em></p>
        </div>
      </footer>
    </article>
    ${mobilePageNav(edition)}
  </main>`;
}

function fitnessPage(edition) {
  const { code, homePath, copy: { fitness } } = edition;
  const benefits = fitness.benefits.map(({ title, text }) => `<article class="fitness-benefit">
          <h3>${escape(title)}</h3>
          <p>${inline(text, code)}</p>
        </article>`).join('\n        ');
  const guideSteps = fitness.steps.map(({ title, text }) => `<li>
            <h3>${escape(title)}</h3>
            <p>${escape(text)}</p>
          </li>`).join('\n          ');
  const sources = fitnessSources.map((url, index) => `<li><a href="${url}">${escape(fitness.sources[index])}</a></li>`).join('\n          ');
  return `<main class="fitness-main notranslate" id="main" tabindex="-1">
    <a class="fitness-home" href="${homePath}"><span aria-hidden="true">←</span> ${escape(fitness.homeLink)}</a>
    <section class="fitness-hero fitness-section" id="air-walker-overview" aria-labelledby="fitness-title">
      <div class="fitness-intro">
        <h1 id="fitness-title"><span lang="en">Air Walker</span> <span>${escape(fitness.title)}</span></h1>
        <p>${escape(fitness.intro)}</p>
        <a class="fitness-action" href="#getting-started">${escape(fitness.guideLink)} <span aria-hidden="true">↓</span></a>
      </div>
      <div class="fitness-hero-photo">${photograph(fitnessHero, code, true)}</div>
    </section>
    <section class="fitness-section fitness-benefits-section" id="air-walker-benefits" aria-labelledby="benefits-title">
      <h2 id="benefits-title">${escape(fitness.benefitsHeading)}</h2>
      <div class="fitness-benefits">
        ${benefits}
      </div>
    </section>
    <section class="fitness-section fitness-guide" id="getting-started" aria-labelledby="guide-title">
      <h2 id="guide-title">${escape(fitness.guideHeading)}</h2>
      <div class="fitness-guide-photo">${photograph(fitnessGuide, code)}</div>
      <ol class="fitness-steps">
        ${guideSteps}
      </ol>
    </section>
    <section class="fitness-section fitness-donation" id="donated-air-walker" aria-labelledby="fitness-donation-title">
      ${photograph(donationAlbum[0], code)}
      <div>
        <h2 id="fitness-donation-title">${inline(fitness.locationHeading, code)}</h2>
        <p>${inline(fitness.locationText, code)}</p>
        <a href="${homePath}#album-proof">${escape(fitness.locationLink)} <span aria-hidden="true">↗</span></a>
      </div>
      <div class="fitness-map" id="school-map">
        <div class="fitness-map-header">
          <p>${escape(edition.copy.sections.gift.address)}</p>
          <a href="${schoolMap.link}" target="_blank" rel="noopener">${escape(fitness.mapLink)} <span aria-hidden="true">↗</span></a>
        </div>
        <iframe src="${escape(schoolMap.embed)}" title="${escape(fitness.mapTitle)}" width="600" height="450"
          loading="lazy" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>
      </div>
    </section>
    <footer class="fitness-section fitness-sources" id="fitness-sources">
      <details>
        <summary>${escape(fitness.sourcesHeading)}</summary>
        <ul>
          ${sources}
        </ul>
      </details>
      <p>${escape(fitness.photoCredits)} · <a href="https://www.pexels.com/photo/outdoor-fitness-for-seniors-in-urban-park-36968967/">Ayşegül Aytören</a> · <a href="https://www.pexels.com/photo/elderly-woman-exercising-outdoors-in-vietnam-35505932/">Thái Trường Giang</a></p>
    </footer>
    ${mobilePageNav(edition)}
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
  ...donationAlbum.map(async ({ src }) => {
    const destination = new URL(src.slice(1), output);
    await mkdir(new URL('.', destination), { recursive: true });
    await cp(new URL(src.slice(1), sourceDir), destination);
  }),
  writeFile(new URL('forget_me_not_rounded.svg', output), roundedFavicon),
  ...editions.map(edition => writeFile(new URL(edition.file, output), page(edition, { content: memorial(edition) }))),
  ...fitnessEditions.map(async edition => {
    const destination = new URL(edition.file, output);
    await mkdir(new URL('.', destination), { recursive: true });
    await writeFile(destination, page(edition, { content: fitnessPage(edition), fitness: true }));
  }),
  writeFile(new URL('404.html', output), page(defaultEdition, {
    missing: true,
    content: `${missingPage(defaultEdition)}\n  ${errorEditions}`,
  })),
]);
console.log('Built the memorial and Air Walker guide in Myanmar and English, with a localized 404 page.');
