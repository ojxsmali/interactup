// Runs after `vite build`. Writes the page's real text into dist/index.html, so search engines and AI
// assistants that do not run JavaScript can read it, plus the structured data, sitemap and llms.txt.
import { readFile, writeFile } from 'node:fs/promises'
import { createServer } from 'vite'
import { createElement } from 'react'
import { renderToString } from 'react-dom/server'

const SITE = 'https://interactup-ojxs.vercel.app/'
const OFFICIAL = 'https://interactup.in/'

// Rendered as if the visitor asked for reduced motion: the ride becomes a list and nothing plays by itself.
globalThis.matchMedia = () => ({ matches: true, addEventListener() {} })

const vite = await createServer({
  server: { middlewareMode: true, hmr: false, ws: false },
  appType: 'custom',
  optimizeDeps: { noDiscovery: true },
  ssr: { noExternal: ['gsap', '@gsap/react', 'lenis'] },
})
const { default: App } = await vite.ssrLoadModule('/src/App.jsx')
const { CIRCLES, COMMUNITY, CONTESTS, FAQ } = await vite.ssrLoadModule('/src/content.js')
// The countdowns would be wrong an hour after the build. The closing dates stay.
const body = renderToString(createElement(App)).replace(/<span class="flaps".*?<\/small><\/span><\/span>/g, '')
await vite.close()

const org = { '@id': `${OFFICIAL}#organization` }
const data = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'Organization',
      ...org,
      name: 'InteractUp',
      url: OFFICIAL,
      description: FAQ[0][1],
      areaServed: 'IN',
      sameAs: ['https://www.linkedin.com/company/interactup/', 'https://www.instagram.com/interactup/'],
    },
    {
      '@type': 'WebPage',
      '@id': SITE,
      url: SITE,
      name: 'InteractUp: free public speaking community in India',
      description: 'A redesign concept for InteractUp by Ojas Mali.',
      inLanguage: 'en-IN',
      about: org,
      author: { '@type': 'Person', name: 'Ojas Mali', url: 'https://ojasmali.in' },
    },
    {
      '@type': 'FAQPage',
      '@id': `${SITE}#questions`,
      mainEntity: FAQ.map(([name, text]) => ({
        '@type': 'Question',
        name,
        acceptedAnswer: { '@type': 'Answer', text },
      })),
    },
    {
      '@type': 'ItemList',
      name: 'InteractUp groups',
      itemListElement: CIRCLES.map(({ name, text }, i) => ({
        '@type': 'ListItem',
        position: i + 1,
        item: { '@type': 'Thing', name, description: text },
      })),
    },
  ],
}

const page = await readFile('dist/index.html', 'utf8')
const full = page
  .replace('<div id="root"></div>', () => `<div id="root">${body}</div>`)
  .replace('</head>', () => `  <script type="application/ld+json">${JSON.stringify(data).replaceAll('<', '\\u003c')}</script>\n  </head>`)
if (!full.includes(body)) throw new Error('No empty #root in dist/index.html to fill')
await writeFile('dist/index.html', full)

const day = iso => new Date(iso).toLocaleDateString('en-IN', { dateStyle: 'long', timeZone: 'Asia/Kolkata' })
await writeFile(
  'dist/llms.txt',
  `# InteractUp

> ${FAQ[0][1]}

This page is a redesign concept by Ojas Mali. The official website is ${OFFICIAL}

## Questions
${FAQ.slice(1).map(([q, a]) => `\n### ${q}\n${a}\n`).join('')}
## Groups

${CIRCLES.map(c => `- ${c.name}: ${c.text}`).join('\n')}

## Contests

${CONTESTS.map(c => `- [${c.name}](${c.link}): ${c.win}. ${c.team}. Entries close ${day(c.closes)}. ${c.text}`).join('\n')}

## Links

- [Join free on WhatsApp](${COMMUNITY})
- [LinkedIn](https://www.linkedin.com/company/interactup/)
- [Instagram](https://www.instagram.com/interactup/)
`,
)
await writeFile('dist/robots.txt', `User-agent: *\nAllow: /\n\nSitemap: ${SITE}sitemap.xml\n`)
await writeFile(
  'dist/sitemap.xml',
  `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>${SITE}</loc>
    <lastmod>${new Date().toISOString().slice(0, 10)}</lastmod>
  </url>
</urlset>
`,
)
console.log('Prerendered', Math.round(body.length / 1024), 'KB of page')
