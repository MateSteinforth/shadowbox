import IconArrowLeft from '~/components/icons/arrow-left.svg?react';
import Button from '~/components/ui/Button';
import { usePageMeta } from '~/hooks/usePageMeta';
import { createFaqStructuredData } from '~/lib/pageStructuredData';

const faqContent = [
  {
    question: `Is it safe to edit projects on my device?`,
    answer: `<p>Projects are only written when you press Save. Before every save the app checks the project and keeps a backup in your browser. Afterwards it reads everything back and compares it. You can restore or download these backups on the Backups page.</p><p>Samples are written when you press Send under Pads, Kits. Overwriting or deleting a sample shows a warning first and cannot be undone, because these backups do not contain samples. Use "Back up everything" on the Backups page to save all projects and samples in one file.</p><p>The project format is not documented by Teenage Engineering, so some risk remains. Make a full backup with the official EP Sample Tool before you start.</p>`,
  },
  {
    question: `Which devices can I use?`,
    answer: `<p>Editing works with the EP-133. Projects of the EP-1320 and EP-40 can be viewed and exported.</p><p>You need a browser that can reach MIDI devices, such as Chrome or Edge on a computer, or Chrome on Android. It does not work on iPhones and iPads.</p>`,
  },
  {
    question: `Why does the exported project sound different from the device?`,
    answer: `<p>The device has its own effects and time stretching that a DAW cannot reproduce exactly, and fader automation is not exported yet. If you want the real sound, export WAV stems, or choose the Ableton format and record the real audio of each group.</p>`,
  },
  {
    question: `Can I export the audio of my tracks?`,
    answer: `<p>Yes, per group. Choose WAV stems on the Export page to get one file per group for any DAW. Or choose the Ableton format and enable "Record real audio of each group". The device can only stream one stereo mix over USB, so the app plays every scene once per group and records it in real time, with effects. In an Ableton project the recordings are audio tracks, and the MIDI tracks are muted. It works with the EP-133 on OS 2.5 or newer.</p><p>To solo a group, the app temporarily overwrites a project slot of your choice and restores it afterwards. Make a full backup with the official EP Sample Tool first.</p>`,
  },
  {
    question: `My DAW is not supported. What can I do?`,
    answer: `<p>Export WAV stems for the real sound, or MIDI for the notes. Every DAW can open both. Many DAWs also support DAWproject.</p>`,
  },
  {
    question: `Can I use it without connecting my device?`,
    answer: `<p>Yes. Open or drop a <code>.pak</code> backup file made with the official EP Sample Tool or with Shadowbox to view and export its projects. <code>.tar</code> project files need a connected device, because they do not contain the samples.</p>`,
  },
  {
    question: `I found a bug. What should I do?`,
    answer: `<p>Please open an issue on <a href="https://github.com/MateSteinforth/shadowbox/issues" target="_blank" rel="noopener noreferrer">GitHub</a>.</p>`,
  },
  {
    question: `Is this officially approved by Teenage Engineering?`,
    answer: `<p>No. This is an open source project made by fans and is not affiliated with or authorized by Teenage Engineering.</p>`,
  },
];

const structuredData = createFaqStructuredData(faqContent);

function Faq() {
  usePageMeta({
    title: 'Shadowbox FAQ',
    description:
      'Answers about editing EP-133 projects, exports, supported devices and backups in Shadowbox.',
    path: '/faq',
    structuredData,
  });

  return (
    <main className="card my-4 mx-3 max-w-3xl border border-base-300 bg-base-100 p-5 flex flex-col gap-6 md:mx-auto">
      <Button size="sm" variant="ghost" className="mr-auto" to="/">
        <span className="inline-flex items-center gap-2">
          <IconArrowLeft className="w-4 h-4" />
          Back
        </span>
      </Button>

      <h1 className="text-2xl font-bold mb-4">Shadowbox FAQ</h1>

      {faqContent.map(({ question, answer }) => (
        <section key={question}>
          <h2 className="text-xl font-semibold mb-2">{question}</h2>
          <div
            className="text-sm wrap-anywhere [&_p+p]:mt-4 [&_ul]:list-disc [&_ul]:list-inside [&_ul]:my-2 [&_a]:text-primary [&_a]:underline"
            dangerouslySetInnerHTML={{ __html: answer }}
          />
        </section>
      ))}
    </main>
  );
}

export default Faq;
