// Turns YouTube / Google Drive share links into links that play inside the portal

export function youtubeId(url) {
  try {
    const u = new URL(url);
    const host = u.hostname.replace(/^www\.|^m\./, '');
    if (host === 'youtu.be') return u.pathname.slice(1).split('/')[0] || null;
    if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
      if (u.searchParams.get('v')) return u.searchParams.get('v');
      const m = u.pathname.match(/^\/(embed|shorts|live)\/([\w-]{6,})/);
      if (m) return m[2];
    }
  } catch {
    /* not a valid URL */
  }
  return null;
}

export function driveId(url) {
  try {
    const u = new URL(url);
    if (!u.hostname.endsWith('drive.google.com') && !u.hostname.endsWith('docs.google.com')) return null;
    const m = u.pathname.match(/\/d\/([\w-]{10,})/);
    if (m) return m[1];
    return u.searchParams.get('id');
  } catch {
    return null;
  }
}

// Link to show inside an <iframe>, or null if it can only be opened in a new tab
export function embedUrl(url) {
  const yt = youtubeId(url);
  if (yt) return `https://www.youtube-nocookie.com/embed/${yt}?rel=0&modestbranding=1`;
  const drive = driveId(url);
  if (drive) return `https://drive.google.com/file/d/${drive}/preview`;
  return null;
}

export const TYPE_LABEL = { video: 'Video lecture', pdf: 'PDF notes', link: 'Link' };
