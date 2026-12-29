import clsx from 'clsx';
import useDevice from '~/hooks/useDevice';
import useDeviceOverview from '~/hooks/useDeviceOverview';
import usePlayedNotes from '~/hooks/usePlayedNotes';
import useSoundLibrary from '~/hooks/useSoundLibrary';
import { GROUPS } from '~/lib/constants';
import { GROUP_BACKGROUNDS } from '~/lib/editor/colors';
import { formatBytes } from '~/lib/editor/samples';
import { getPadNote } from '~/lib/midi/live';

const PADS = Array.from({ length: 12 }, (_, pad) => pad);

function DeviceCard() {
  const { device } = useDevice();
  const { data, isLoading } = useDeviceOverview();
  const { nodes, usedBytes } = useSoundLibrary({ shouldLoadNames: false });
  const playedNotes = usePlayedNotes();

  if (!device) {
    return null;
  }

  const { product, os_version: version } = device.metadata;
  const stats = [
    { label: 'Active project', value: data?.projectId, isLoading },
    { label: 'BPM', value: data?.bpm, isLoading },
    { label: 'Scenes', value: data?.scenes, isLoading },
    { label: 'Patterns', value: data?.patterns, isLoading },
    { label: 'Samples', value: nodes?.length, isLoading: !nodes },
    {
      label: 'Memory used',
      value: nodes ? formatBytes(usedBytes) : null,
      isLoading: !nodes,
    },
  ];

  return (
    <section
      className="card w-full gap-4 border border-base-300 bg-base-100 p-4"
      aria-label="Device"
    >
      <div className="flex items-center gap-3">
        <span className="relative flex size-2.5">
          <span className="absolute size-full rounded-full bg-success opacity-60 motion-safe:animate-ping" />
          <span className="size-full rounded-full bg-success" />
        </span>
        <h2 className="font-semibold">{product || 'Device'} connected</h2>
        {version && <span className="ml-auto text-sm opacity-70">OS {version}</span>}
      </div>
      <dl className="grid grid-cols-3 gap-x-3 gap-y-4">
        {stats.map(({ label, value, isLoading: isPending }) => (
          <div key={label} className="flex min-w-0 flex-col-reverse">
            <dt className="text-sm opacity-70">{label}</dt>
            <dd className="text-xl font-semibold tabular-nums">
              {value ?? (isPending ? <span className="loading loading-dots loading-sm" /> : '–')}
            </dd>
          </div>
        ))}
      </dl>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3 border-t border-base-300 pt-4">
        <div className="flex gap-3" aria-hidden="true">
          {GROUPS.map(({ id }) => (
            <div key={id} className="grid grid-cols-3 gap-1">
              {PADS.map((pad) => {
                const isLit = playedNotes.has(getPadNote(id, pad));
                return (
                  <span
                    key={pad}
                    data-lit={isLit}
                    className={clsx(
                      'size-2.5 rounded-xs',
                      isLit ? GROUP_BACKGROUNDS[id] : 'bg-base-300',
                    )}
                  />
                );
              })}
            </div>
          ))}
        </div>
        <p className="flex-1 basis-32 text-sm opacity-70">
          Hit a pad on the device and it lights up here.
        </p>
      </div>
    </section>
  );
}

export default DeviceCard;
