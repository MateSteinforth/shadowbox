import clsx from 'clsx';
import { useState } from 'preact/hooks';
import { Link } from 'wouter-preact';
import Icon from '~/components/Icon';
import { COMBO_SECTIONS, ComboSection, MANUAL_URL, SYSTEM_SECTIONS } from './combos';
import { FAQ } from './faq';
import { APP_SECTIONS } from './sections';

function filterSections(sections: ComboSection[], query: string) {
  return sections
    .map((section) => ({
      ...section,
      combos: section.combos.filter(({ keys, action }) =>
        `${section.title} ${keys} ${action}`.toLowerCase().includes(query),
      ),
    }))
    .filter(({ combos }) => combos.length > 0);
}

function Sections({ sections }: { sections: ComboSection[] }) {
  return (
    <div className="gap-3 lg:columns-2 xl:columns-3">
      {sections.map(({ title, path, combos }) => (
        <section
          key={title}
          className="card mb-3 break-inside-avoid border border-line bg-base-100 p-3 md:px-4"
        >
          <div className="mb-2 flex items-center justify-between gap-2">
            <h3 className="font-semibold">{title}</h3>
            <a
              className="link text-sm"
              href={`${MANUAL_URL}${path}`}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`${title} in the manual`}
            >
              Manual
            </a>
          </div>
          <dl className="divide-y divide-base-300 text-sm">
            {combos.map(({ keys, action }) => (
              <div key={`${keys}${action}`} className="grid grid-cols-[2fr_3fr] gap-3 py-1">
                <dt className="font-medium">{keys}</dt>
                <dd>{action}</dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
    </div>
  );
}

const TABS = [
  { id: 'shadowbox', label: 'Shadowbox' },
  { id: 'combos', label: 'Button combos' },
  { id: 'codes', label: 'System codes' },
  { id: 'faq', label: 'FAQ' },
];

function GuideView() {
  const [search, setSearch] = useState('');
  const [tab, setTab] = useState(
    () => TABS.find(({ id }) => `#${id}` === window.location.hash)?.id ?? TABS[0].id,
  );

  const query = search.trim().toLowerCase();
  const combos = filterSections(COMBO_SECTIONS, query);
  const codes = filterSections(SYSTEM_SECTIONS, query);

  const openTab = (id: string) => {
    setTab(id);
    window.history.replaceState(null, '', `#${id}`);
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <nav className="join mr-auto" aria-label="Guide sections">
          {TABS.map(({ id, label }) => (
            <button
              type="button"
              key={id}
              aria-pressed={id === tab && !query}
              className={clsx(
                'btn btn-sm join-item sm:px-5',
                id === tab && !query && 'btn-neutral',
              )}
              onClick={() => {
                setSearch('');
                openTab(id);
              }}
            >
              {label}
            </button>
          ))}
        </nav>
        <input
          type="search"
          className="input input-sm w-52"
          placeholder="Search button combos"
          aria-label="Search button combos"
          value={search}
          onInput={(event) => setSearch(event.currentTarget.value)}
        />
        <a className="btn btn-sm" href={MANUAL_URL} target="_blank" rel="noopener noreferrer">
          Official EP-133 manual
        </a>
      </div>

      {query && (
        <>
          <Sections sections={[...combos, ...codes]} />
          {combos.length + codes.length === 0 && (
            <p className="py-6 text-center text-sm opacity-70">Nothing found.</p>
          )}
        </>
      )}

      {!query && tab === 'shadowbox' && (
        <>
          <h1 className="font-semibold text-xl">What Shadowbox does</h1>
          <p className="text-sm">
            Shadowbox edits the projects and samples of your EP-133. Choose a project at the top,
            change it in the sections below and press Send now. Or turn on Auto, and every change is
            sent to the device by itself, as soon as it is not playing. Undo works for changes that
            were already sent, too.
          </p>
          <nav
            className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3"
            aria-label="Sections of Shadowbox"
          >
            {APP_SECTIONS.map(({ path, icon, title, text }) => (
              <Link
                key={path}
                href={path}
                className="card border border-line bg-base-100 px-3 py-2 text-sm hover:border-primary"
              >
                <span className="flex items-center gap-2 font-semibold">
                  <Icon name={icon} className="size-4 shrink-0 text-primary" />
                  {title}
                </span>
                <span className="opacity-70">{text}</span>
              </Link>
            ))}
          </nav>
        </>
      )}

      {!query && tab === 'combos' && (
        <>
          <div className="grid gap-x-8 gap-y-2 text-sm lg:grid-cols-2">
            <p>
              The EP-133 hides most of its functions behind button combos. Two rules explain almost
              all of them: hold SHIFT and press a button for its second function, or hold a button
              and use the pads, minus / plus or the knobs to change what it stands for.
            </p>
            <p className="opacity-70">
              How it is organised: the device holds 9 projects. A project has 4 groups (A to D) with
              12 pads each. Every group has its own patterns, a scene plays one pattern per group,
              and a song is a list of scenes.
            </p>
          </div>
          <Sections sections={combos} />
        </>
      )}

      {!query && tab === 'codes' && (
        <>
          <p className="text-sm">
            Press SHIFT + ERASE, type the code, press ENTER. These settings belong to the device,
            not to a project, so they cannot be changed from here.
          </p>
          <Sections sections={codes} />
        </>
      )}

      {!query && tab === 'faq' && (
        <section id="faq" className="flex max-w-4xl flex-col gap-2" aria-label="FAQ">
          {FAQ.map(({ question, answer }) => (
            <details key={question} className="card block border border-line bg-base-100 text-sm">
              <summary className="cursor-pointer px-3 py-2 font-semibold">{question}</summary>
              <div
                className="wrap-anywhere px-3 pb-3 [&_a]:underline [&_p+p]:mt-2"
                dangerouslySetInnerHTML={{ __html: answer }}
              />
            </details>
          ))}
        </section>
      )}
    </div>
  );
}

export default GuideView;
