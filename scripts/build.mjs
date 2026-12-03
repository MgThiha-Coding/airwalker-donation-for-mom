import { cp, mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import { description, donation, name, portrait, siteUrl, title } from '../src/memorial.mjs';

const publicDir = new URL('../public/', import.meta.url);
const output = new URL('../dist/', import.meta.url);
const burmese = JSON.parse(await readFile(new URL('../src/burmese.json', import.meta.url), 'utf8'));
const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
const escape = value => value.replace(/[&<>"]/g, character => entities[character]);

const installedPhoto = donation.confirmed ? donation.photo : null;
if (donation.confirmed && !installedPhoto) {
  throw new Error('Add a photograph of the installed Air Walker before publishing the confirmed donation.');
}

for (const photo of [portrait, installedPhoto].filter(Boolean)) {
  const { src, width, height, alt } = photo;
  const validPath = /^\/(?:[a-z\d_-]+\/)*[a-z\d_-]+\.(?:avif|jpe?g|png|webp)$/i.test(src);
  if (!validPath || ![width, height].every(value => Number.isInteger(value) && value > 0) || !alt?.trim()) {
    throw new Error('Each photograph needs a local path, pixel dimensions, and descriptive alt text.');
  }
  if (!(await stat(new URL(src.slice(1), publicDir))).isFile()) {
    throw new Error(`No photograph found at ${src}.`);
  }
}

const gratitude = [...burmese.gratitude];
if (!donation.confirmed) {
  gratitude[2] = gratitude[2].replace('ပြုလုပ်ခဲ့တဲ့', 'ပြုလုပ်မယ့်');
}

const sections = [
  { id: 'asking-for-help', date: 'November 23, 2026', time: '2026-11-23', heading: 'The Day We Asked for Help', paragraphs: burmese.help },
  { id: 'goodbye', date: 'November 2026', time: '2026-11', heading: 'The Goodbye We Never Wanted', paragraphs: burmese.goodbye },
  {
    id: 'the-gift',
    date: 'December 2026',
    time: '2026-12',
    heading: 'A Gift in Her Memory',
    paragraphs: donation.confirmed ? burmese.gift : donation.plannedParagraphs,
    note: `${donation.location} · ${donation.confirmed ? 'Installed' : 'Ordered · Installation planned'}`,
    photo: installedPhoto,
  },
  { id: 'gratitude', heading: 'To Everyone Who Was There for Us', paragraphs: gratitude },
];

const sharePhoto = portrait ?? installedPhoto;

function page({ pageTitle, missing = false, content }) {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="theme-color" content="#fdfaf4">
  <title>${escape(pageTitle)}</title>
  <link rel="icon" href="/favicon.svg" type="image/svg+xml">
  <link rel="preload" href="/fonts/cormorant-regular.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="stylesheet" href="/memorial.css">
  ${missing ? '<meta name="robots" content="noindex">' : `<meta name="description" content="${escape(description)}">
  <link rel="canonical" href="${siteUrl}">
  <meta property="og:type" content="website">
  <meta property="og:title" content="${escape(title)}">
  <meta property="og:description" content="${escape(description)}">
  <meta property="og:url" content="${siteUrl}">
  ${sharePhoto ? `<meta property="og:image" content="${siteUrl}${sharePhoto.src}">
  <meta property="og:image:width" content="${sharePhoto.width}">
  <meta property="og:image:height" content="${sharePhoto.height}">
  <meta property="og:image:alt" content="${escape(sharePhoto.alt)}">` : ''}`}
</head>
<body id="top">
  <a class="skip-link" href="#main">Skip to content</a>
  ${content}
</body>
</html>
`;
}

function photograph(photo) {
  return photo ? `<img src="${photo.src}" width="${photo.width}" height="${photo.height}" alt="${escape(photo.alt)}" loading="lazy" decoding="async">` : '';
}

function chapter({ id, date, time, heading, paragraphs, note, photo }) {
  return `<section class="chapter" id="${id}" aria-labelledby="${id}-title">
        <h2 id="${id}-title">${date ? `<time datetime="${time}">${date}</time> — ` : ''}${heading}</h2>
        ${note ? `<p class="chapter-note">${escape(note)}</p>` : ''}
        ${paragraphs.map(paragraph => `<p lang="my">${escape(paragraph).replace(/Leg Swing \(Air Walker\)|Facebook|Website/g, '<span lang="en">$&</span>')}</p>`).join('\n        ')}
        ${photograph(photo)}
      </section>`;
}

const memorial = page({ pageTitle: title, content: `<main id="main" tabindex="-1">
    <article class="essay" aria-labelledby="memorial-title">
      <header class="opening">
        <h1 id="memorial-title">A Kindness That Lives On</h1>
        <p class="subtitle">Some kindness stays with us forever.</p>
        <p class="dedication">In Loving Memory of ${name}</p>
        <p class="intro">A family’s remembrance, with gratitude for the kindness behind ${donation.confirmed ? 'an Air Walker donated in her memory' : 'a planned Air Walker donation'}.</p>
        ${photograph(portrait)}
      </header>
      ${sections.map(chapter).join('\n      ')}
      <footer class="closing">
        <p><strong>Thank you for being part of our story.</strong></p>
        <p><em>With love and gratitude.</em></p>
      </footer>
    </article>
  </main>` });

const missing = page({ pageTitle: `Page not found | ${name}`, missing: true, content: `<main id="main" class="essay" tabindex="-1">
    <h1>Page not found</h1>
    <p class="dedication">In Loving Memory of ${name}</p>
    <p class="intro"><a href="/">Return to the memorial</a></p>
  </main>` });

await mkdir(output, { recursive: true });
await cp(publicDir, output, { recursive: true });
await Promise.all([
  writeFile(new URL('index.html', output), memorial),
  writeFile(new URL('404.html', output), missing),
]);
console.log('Built the memorial and custom 404 page in dist/.');
