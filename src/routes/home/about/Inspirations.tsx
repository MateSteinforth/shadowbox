const INSPIRATIONS = [
  {
    name: 'EP-133: Export To DAW',
    url: 'https://github.com/phones24/ep133-export-to-daw',
    text: 'by phones24. Shadowbox is built on it: device connection and all DAW exports.',
  },
  {
    name: 'ep-series-sysex',
    url: 'https://github.com/kmorrill/ep-series-sysex',
    text: 'by kmorrill. Documentation of the project format and of safe writing to the device.',
  },
  {
    name: 'Best Friend',
    url: 'https://epbf.app/',
    text: 'Companion app. Inspired the scene, song and pad editing.',
  },
  {
    name: 'PunchKit',
    url: 'https://punchkit.dev/',
    text: 'Inspired the kit builder and sample import.',
  },
  {
    name: 'Ringside for K.O. II',
    url: 'https://play.google.com/store/apps/details?id=com.deestechhq.ringside',
    text: 'Inspired the mixer, live playing, tap tempo and the button combo guide.',
  },
  {
    name: 'Cornerman for K.O. II',
    url: 'https://apps.apple.com/us/app/cornerman-for-k-o-ii/id6499280264',
    text: 'Inspired the whole-device backup.',
  },
];

function Inspirations() {
  return (
    <section>
      <h2 className="mb-2 font-semibold">Inspiration and thanks</h2>
      <ul className="grid gap-2 sm:grid-cols-2">
        {INSPIRATIONS.map(({ name, url, text }) => (
          <li
            key={url}
            className="rounded-field border border-base-300 bg-base-100 px-3 py-2 text-sm"
          >
            <a className="link font-medium" href={url} target="_blank" rel="noopener noreferrer">
              {name}
            </a>
            <p className="opacity-70">{text}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default Inspirations;
