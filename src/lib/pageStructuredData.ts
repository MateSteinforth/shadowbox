const SITE_URL = 'https://matesteinforth.github.io/shadowbox';

export interface StructuredData {
  '@context': string;
  '@graph': object[];
}

const website = {
  '@type': 'WebSite',
  '@id': `${SITE_URL}/#website`,
  url: `${SITE_URL}/`,
  name: 'Shadowbox',
  inLanguage: 'en',
  publisher: { '@id': `${SITE_URL}/#author` },
};

const author = {
  '@type': 'Person',
  '@id': `${SITE_URL}/#author`,
  name: 'Mate Steinforth',
  url: 'https://github.com/MateSteinforth',
};

const application = {
  '@type': 'WebApplication',
  '@id': `${SITE_URL}/#app`,
  name: 'Shadowbox',
  url: `${SITE_URL}/`,
  description:
    'Edit songs, patterns and pads of your EP-133 and export projects to Ableton Live, DAWproject, REAPER or MIDI in your browser. No install; works with WebMIDI.',
  applicationCategory: 'MusicApplication',
  operatingSystem: 'Any modern browser',
  browserRequirements: 'Requires WebMIDI support',
  isAccessibleForFree: true,
  offers: {
    '@type': 'Offer',
    price: '0',
    priceCurrency: 'USD',
  },
  isBasedOn: 'https://github.com/phones24/ep133-export-to-daw',
  featureList: [
    'Edit songs, scenes, patterns and pads of the EP-133',
    'Export EP-133, EP-1320 and EP-40 projects to Ableton Live',
    'Record WAV stems of each group for any DAW',
    'Slice, normalize and tune samples for EP-133 kits',
    'Export to DAWproject, REAPER, MIDI and FastTracker 2',
    'Export projects from .pak or .ppak backup files',
    'Works offline as a progressive web app',
  ],
  screenshot: `${SITE_URL}/shadowbox.png`,
  author: { '@id': `${SITE_URL}/#author` },
  sameAs: ['https://github.com/MateSteinforth/shadowbox'],
};

export function createFaqStructuredData(
  content: { question: string; answer: string }[],
): StructuredData {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'FAQPage',
        '@id': `${SITE_URL}/faq#faq`,
        url: `${SITE_URL}/faq`,
        name: 'Shadowbox FAQ',
        inLanguage: 'en',
        mainEntity: content.map(({ question, answer }) => ({
          '@type': 'Question',
          name: question,
          acceptedAnswer: {
            '@type': 'Answer',
            text: answer,
          },
        })),
      },
      website,
      author,
    ],
  };
}

export const pageStructuredData: Record<string, StructuredData> = {
  '/': {
    '@context': 'https://schema.org',
    '@graph': [application, website, author],
  },
};

export function serializeStructuredData(data: unknown) {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}

export function updatePageStructuredData(
  path: string,
  noindex = false,
  structuredData?: StructuredData,
) {
  const data = noindex ? undefined : (structuredData ?? pageStructuredData[path]);
  let script = document.head.querySelector<HTMLScriptElement>('#page-structured-data');

  if (!data) {
    script?.remove();
    return;
  }

  if (!script) {
    script = document.createElement('script');
    script.id = 'page-structured-data';
    script.type = 'application/ld+json';
    document.head.appendChild(script);
  }

  script.textContent = serializeStructuredData(data);
}
