document.addEventListener('click', event => {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

  const link = event.target.closest('.album-photos a');
  const viewer = link?.closest('.donation-album').querySelector('.album-viewer');
  if (typeof viewer?.showModal !== 'function') return;

  const photo = link.querySelector('img').cloneNode();
  photo.loading = 'eager';
  viewer.querySelector('img')?.remove();
  viewer.append(photo);
  viewer.showModal();
  event.preventDefault();
});
