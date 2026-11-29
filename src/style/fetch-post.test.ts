import { describe, expect, it } from 'vitest';
import { extractPost, fetchLinkedInPost, isAllowedPostUrl } from './fetch-post.js';

const html = (head: string) => `<html><head>${head}</head><body></body></html>`;

describe('isAllowedPostUrl', () => {
  it('only allows https LinkedIn hosts', () => {
    expect(isAllowedPostUrl('https://www.linkedin.com/posts/jane_abc')).not.toBeNull();
    expect(isAllowedPostUrl('https://lnkd.in/abc')).not.toBeNull();
    expect(isAllowedPostUrl('http://www.linkedin.com/posts/x')).toBeNull();
    expect(isAllowedPostUrl('https://linkedin.com.evil.io/posts/x')).toBeNull();
    expect(isAllowedPostUrl('https://www.linkedin.com:8443/posts/x')).toBeNull();
    expect(isAllowedPostUrl('https://169.254.169.254/latest')).toBeNull();
    expect(isAllowedPostUrl('not a url')).toBeNull();
  });
});

describe('extractPost', () => {
  it('prefers JSON-LD articleBody', () => {
    const ld = JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'SocialMediaPosting',
      articleBody: 'I hired wrong three times.\n\nHere is what I changed &amp; why.',
      author: { '@type': 'Person', name: 'Jane Doe' },
    });
    expect(
      extractPost(
        html(
          `<script type="application/ld+json">${ld}</script><meta property="og:description" content="short">`,
        ),
      ),
    ).toEqual({
      text: 'I hired wrong three times.\n\nHere is what I changed & why.',
      author: 'Jane Doe',
    });
  });

  it('falls back to og:description and the author from og:title', () => {
    expect(
      extractPost(
        html(
          `<meta property="og:title" content="I hired wrong… | Jane Doe | 12 comments"><meta property="og:description" content="I hired wrong three times &#8212; here is why.">`,
        ),
      ),
    ).toEqual({ text: 'I hired wrong three times — here is why.', author: 'Jane Doe' });
  });

  it('returns null when nothing useful is present', () => {
    expect(extractPost(html('<title>LinkedIn</title>'))).toBeNull();
    expect(
      extractPost(
        html(
          `<meta property="og:title" content="LinkedIn"><meta property="og:description" content="500 million+ members | Manage your professional identity. Build and engage with your professional network.">`,
        ),
      ),
    ).toBeNull();
  });
});

describe('fetchLinkedInPost', () => {
  const page = html(
    `<meta property="og:description" content="A long enough post body for the test.">`,
  );

  it('rejects non-LinkedIn URLs without fetching', async () => {
    let called = false;
    await expect(
      fetchLinkedInPost('https://example.com/x', async () => {
        called = true;
        return new Response('');
      }),
    ).rejects.toThrow(/LinkedIn/);
    expect(called).toBe(false);
  });

  it('returns null on LinkedIn 999 and auth-wall redirects', async () => {
    expect(
      await fetchLinkedInPost(
        'https://www.linkedin.com/posts/x',
        async () => ({ status: 999, ok: false, headers: new Headers(), body: null }) as Response,
      ),
    ).toBeNull();
    expect(
      await fetchLinkedInPost(
        'https://www.linkedin.com/posts/x',
        async () =>
          new Response(null, {
            status: 302,
            headers: { location: 'https://www.linkedin.com/authwall?trk=x' },
          }),
      ),
    ).toBeNull();
  });

  it('follows lnkd.in redirects to linkedin.com but not elsewhere', async () => {
    const seen: string[] = [];
    const post = await fetchLinkedInPost('https://lnkd.in/abc', async (input) => {
      const u = String(input);
      seen.push(u);
      return u.startsWith('https://lnkd.in')
        ? new Response(null, {
            status: 301,
            headers: { location: 'https://www.linkedin.com/posts/jane' },
          })
        : new Response(page, { status: 200 });
    });
    expect(post?.text).toBe('A long enough post body for the test.');
    expect(seen).toEqual(['https://lnkd.in/abc', 'https://www.linkedin.com/posts/jane']);

    expect(
      await fetchLinkedInPost(
        'https://lnkd.in/abc',
        async () =>
          new Response(null, { status: 301, headers: { location: 'http://10.0.0.1/admin' } }),
      ),
    ).toBeNull();
  });
});
