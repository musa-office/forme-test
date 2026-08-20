/**
 * Wishlist and compare — two small stores sharing one implementation.
 *
 * Both are lists of slugs with the same needs: persist, sync across tabs,
 * notify subscribers. The source had a wishlist button on every card that only
 * toggled its own colour, and a compare bar that was rendered but never
 * populated.
 *
 * Compare is capped: the bar has room for four, and a comparison of nine
 * chairs is not a comparison.
 */

type Listener = (slugs: string[]) => void;

interface ListStore {
  has(slug: string): boolean;
  toggle(slug: string): boolean;
  remove(slug: string): void;
  clear(): void;
  all(): string[];
  subscribe(listener: Listener): () => void;
  init(): void;
}

function createListStore(key: string, limit = Infinity): ListStore {
  let slugs: string[] = [];
  const listeners = new Set<Listener>();

  const read = (): string[] => {
    try {
      const raw = localStorage.getItem(key);
      const parsed = raw ? (JSON.parse(raw) as unknown) : [];
      return Array.isArray(parsed) ? parsed.filter((s): s is string => typeof s === 'string') : [];
    } catch {
      return [];
    }
  };

  const write = () => {
    try {
      localStorage.setItem(key, JSON.stringify(slugs));
    } catch {
      /* Private mode or quota — the list still works for this tab. */
    }
  };

  const notify = () => {
    for (const listener of listeners) listener([...slugs]);
  };

  return {
    has: (slug) => slugs.includes(slug),

    toggle(slug) {
      if (slugs.includes(slug)) {
        slugs = slugs.filter((s) => s !== slug);
      } else {
        // Drop the oldest rather than refusing — a full compare bar that
        // silently ignores clicks reads as broken.
        slugs = [...slugs, slug].slice(-limit);
      }
      write();
      notify();
      return slugs.includes(slug);
    },

    remove(slug) {
      slugs = slugs.filter((s) => s !== slug);
      write();
      notify();
    },

    clear() {
      slugs = [];
      write();
      notify();
    },

    all: () => [...slugs],

    subscribe(listener) {
      listeners.add(listener);
      listener([...slugs]);
      return () => listeners.delete(listener);
    },

    init() {
      slugs = read();
      notify();
      window.addEventListener('storage', (event) => {
        if (event.key !== key) return;
        slugs = read();
        notify();
      });
    },
  };
}

export const wishlist = createListStore('forme:wishlist');
export const compare = createListStore('forme:compare', 4);
