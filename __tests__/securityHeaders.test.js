import vercel from '../vercel.json';

it('sends the security headers with every page', () => {
  expect(vercel.headers).toHaveLength(1);
  expect(vercel.headers[0].source).toBe('/(.*)');
  const headers = Object.fromEntries(vercel.headers[0].headers.map((h) => [h.key, h.value]));
  expect(headers).toMatchObject({
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
  });
  const csp = headers['Content-Security-Policy'];
  expect(csp).toContain("frame-ancestors 'none'");
  expect(csp).toContain("script-src 'self'");
  expect(csp).not.toMatch(/script-src[^;]*unsafe/);
  expect(csp.match(/connect-src[^;]*/)[0]).toContain('https://places.googleapis.com');
  expect(headers['Permissions-Policy']).toContain('geolocation=(self)');
});
