import { usePageMeta } from '~/hooks/usePageMeta';

function Page404() {
  usePageMeta({
    title: 'Page not found | Shadowbox',
    description: 'The page you are looking for does not exist. Open the app or read the FAQ.',
    path: window.location.pathname,
    noindex: true,
  });

  return (
    <div className="flex flex-col items-center justify-center h-dvh p-4">
      <div className="card p-6 border border-base-300 bg-base-100 text-center max-w-md">
        <h1 className="text-2xl mb-4">404: Not Found</h1>
        <p>The page you are looking for does not exist.</p>
      </div>
    </div>
  );
}

export default Page404;
