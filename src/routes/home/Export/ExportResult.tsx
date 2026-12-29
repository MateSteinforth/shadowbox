import IconFile from '~/components/icons/file.svg?react';
import { formatBytes } from '~/lib/editor/samples';
import { ExportResult as ExportResultData, SampleReport } from '~/types/types';

function ExportResult({
  result,
  sampleReport,
}: {
  result: ExportResultData;
  sampleReport: SampleReport | null;
}) {
  return (
    <section className="flex flex-col gap-3" aria-label="Exported files">
      <h2 className="font-semibold">Ready to download</h2>
      {result.files.map((file) => (
        <a
          key={file.name}
          href={file.url}
          download={file.name}
          className="btn h-auto justify-start py-3 text-left"
        >
          <IconFile className="size-5 shrink-0" />
          <span className="min-w-0 flex-1 break-words">{file.name}</span>
          <span className="shrink-0 font-normal opacity-70">{formatBytes(file.size)}</span>
        </a>
      ))}
      {sampleReport && sampleReport.missing.length === 0 && (
        <p className="text-sm opacity-70">All {sampleReport.downloaded.length} samples included.</p>
      )}
      {sampleReport && sampleReport.missing.length > 0 && (
        <div className="text-sm">
          <p className="text-error">
            {sampleReport.missing.length} samples are missing, {sampleReport.downloaded.length} are
            included.
          </p>
          <ul className="mt-1 max-h-32 overflow-y-auto opacity-70">
            {sampleReport.missing.map((missing) => (
              <li key={missing.name}>
                {missing.name}: {missing.error}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

export default ExportResult;
