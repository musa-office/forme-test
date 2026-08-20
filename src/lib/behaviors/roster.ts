/**
 * The about page's team roster: hovering or focusing a name cross-fades the
 * matching portrait and updates the "01 / 04" counter.
 *
 * Ported from the source. The counter total is derived from the DOM rather
 * than hard-coded, so adding a fifth person to src/data/about.ts is enough.
 */

const PERSON_ACTIVE = 'person--active';
const PHOTO_ACTIVE = 'people__photo--active';

export function initRoster(): void {
  const people = Array.from(document.querySelectorAll<HTMLElement>('.person'));
  const photos = Array.from(document.querySelectorAll<HTMLElement>('.people__photo'));
  const counter = document.querySelector<HTMLElement>('.people__count');
  if (people.length === 0) return;

  const total = String(people.length).padStart(2, '0');

  const activate = (btn: HTMLElement) => {
    if (btn.classList.contains(PERSON_ACTIVE)) return;

    const member = btn.dataset.member;
    people.forEach((p) => p.classList.toggle(PERSON_ACTIVE, p === btn));
    photos.forEach((photo) => photo.classList.toggle(PHOTO_ACTIVE, photo.dataset.member === member));
    if (counter) counter.textContent = `${btn.dataset.index} / ${total}`;
  };

  people.forEach((btn) => {
    // Pointer and keyboard reach the same state — the source bound all three
    // and that is right here: the roster is a preview, not a navigation.
    btn.addEventListener('mouseenter', () => activate(btn));
    btn.addEventListener('focus', () => activate(btn));
    btn.addEventListener('click', () => activate(btn));
  });
}
