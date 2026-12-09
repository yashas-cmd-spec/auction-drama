const PHOTO_CACHE_KEY = 'ad_player_photo_cache_v1';
const memoryCache = new Map<string, string | null>();
const inflightRequests = new Map<string, Promise<string | null>>();

function loadStorageCache(): Record<string, string | null> {
  try {
    const raw = sessionStorage.getItem(PHOTO_CACHE_KEY);
    return raw ? (JSON.parse(raw) as Record<string, string | null>) : {};
  } catch {
    return {};
  }
}

function saveStorageEntry(name: string, url: string | null) {
  try {
    const cache = loadStorageCache();
    cache[name] = url;
    sessionStorage.setItem(PHOTO_CACHE_KEY, JSON.stringify(cache));
  } catch {
    // ignore storage quota errors
  }
}

function normalizeToken(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]/g, '');
}

async function fetchCricketerPhotoFromWikipedia(fullName: string): Promise<string | null> {
  const cleanName = fullName.trim();
  if (!cleanName) return null;

  try {
    // 1. Search Wikipedia specifically with "cricketer" to avoid ambiguous names
    const searchUrl =
      `https://en.wikipedia.org/w/api.php?action=query&generator=search` +
      `&gsrsearch=${encodeURIComponent(`${cleanName} cricketer`)}` +
      `&gsrlimit=4&prop=pageimages|description&piprop=thumbnail&pithumbsize=500&format=json&origin=*`;

    const res = await fetch(searchUrl);
    if (res.ok) {
      const data = (await res.json()) as {
        query?: {
          pages?: Record<
            string,
            {
              index?: number;
              title?: string;
              description?: string;
              thumbnail?: { source?: string };
            }
          >;
        };
      };

      const pages = Object.values(data.query?.pages || {}).sort(
        (a, b) => (a.index ?? 99) - (b.index ?? 99)
      );

      const nameParts = cleanName.split(/\s+/).map(normalizeToken).filter(Boolean);
      const lastToken = nameParts[nameParts.length - 1] || '';

      // Prefer a page whose title contains the player's last name and description mentions cricket
      const best =
        pages.find((p) => {
          const t = normalizeToken(p.title || '');
          const d = (p.description || '').toLowerCase();
          return p.thumbnail?.source && t.includes(lastToken) && d.includes('cricket');
        }) ||
        pages.find((p) => {
          const t = normalizeToken(p.title || '');
          return p.thumbnail?.source && t.includes(lastToken);
        }) ||
        pages.find((p) => Boolean(p.thumbnail?.source));

      if (best?.thumbnail?.source) {
        return best.thumbnail.source;
      }
    }

    // 2. Fallback to direct page summary lookup
    const summaryRes = await fetch(
      `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(
        cleanName.replace(/\s+/g, '_')
      )}`
    );
    if (summaryRes.ok) {
      const summary = (await summaryRes.json()) as {
        description?: string;
        thumbnail?: { source?: string };
      };
      if (summary.thumbnail?.source) {
        return summary.thumbnail.source;
      }
    }
  } catch {
    // Graceful fallback if offline or blocked
  }

  return null;
}

export async function resolvePlayerPhotoUrl(
  fullName: string,
  existingPhotoUrl?: string | null
): Promise<string | null> {
  if (existingPhotoUrl) return existingPhotoUrl;

  const key = fullName.trim().toLowerCase();
  if (!key) return null;

  if (memoryCache.has(key)) {
    return memoryCache.get(key) ?? null;
  }

  const stored = loadStorageCache();
  if (Object.prototype.hasOwnProperty.call(stored, key)) {
    const val = stored[key] ?? null;
    memoryCache.set(key, val);
    return val;
  }

  const existingPromise = inflightRequests.get(key);
  if (existingPromise) return existingPromise;

  const promise = fetchCricketerPhotoFromWikipedia(fullName).then((url) => {
    memoryCache.set(key, url);
    saveStorageEntry(key, url);
    inflightRequests.delete(key);
    return url;
  });

  inflightRequests.set(key, promise);
  return promise;
}
