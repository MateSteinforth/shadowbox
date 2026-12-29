import { useAtomValue } from 'jotai';
import { Link } from 'wouter-preact';
import { deviceFaultAtom } from '~/atoms/deviceFault';
import { PATHS } from '~/lib/paths';

function DeviceFaultNotice() {
  const fault = useAtomValue(deviceFaultAtom);

  if (!fault) {
    return null;
  }

  return (
    <div className="alert alert-error mb-4 flex flex-wrap text-sm" role="alert">
      <p className="min-w-60 flex-1">
        <strong>{fault}</strong> Nothing more is sent to it. Turn the EP-133 off, unplug the USB
        cable, plug it in and turn it on again. If a project looks wrong afterwards, restore it
        under Backups.
      </p>
      <Link href={PATHS.LOG} className="btn btn-sm">
        Open log
      </Link>
    </div>
  );
}

export default DeviceFaultNotice;
