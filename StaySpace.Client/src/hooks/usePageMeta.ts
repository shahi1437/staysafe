import { useEffect } from 'react';

function setTag(selector: string, create: () => HTMLElement, attribute: string, value: string) {
  let tag = document.head.querySelector<HTMLElement>(selector);
  if (!tag) {
    tag = create();
    document.head.appendChild(tag);
  }
  tag.setAttribute(attribute, value);
}

const meta = (name: string) => () => {
  const tag = document.createElement('meta');
  tag.setAttribute('name', name);
  return tag;
};

/** Sets the title and search-engine details of a page and restores the defaults when it closes. */
export function usePageMeta(title: string, description: string, options: { noIndex?: boolean } = {}) {
  const { noIndex = false } = options;
  useEffect(() => {
    const previousTitle = document.title;
    document.title = `${title} | StaySpace`;
    setTag('meta[name="description"]', meta('description'), 'content', description);
    setTag(
      'link[rel="canonical"]',
      () => {
        const link = document.createElement('link');
        link.rel = 'canonical';
        return link;
      },
      'href',
      window.location.origin + window.location.pathname,
    );
    if (noIndex) setTag('meta[name="robots"]', meta('robots'), 'content', 'noindex');

    return () => {
      document.title = previousTitle;
      document.head.querySelector('link[rel="canonical"]')?.remove();
      document.head.querySelector('meta[name="robots"]')?.remove();
    };
  }, [title, description, noIndex]);
}
