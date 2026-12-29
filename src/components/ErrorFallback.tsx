import Button from './ui/Button';

function ErrorFallback() {
  return (
    <div className="flex flex-col items-center justify-center min-h-screen p-4">
      <div className="card max-w-md w-full bg-base-100 border border-base-300 p-6 flex flex-col gap-4">
        <h1 className="text-xl font-medium">Something went wrong</h1>

        <div className="text-sm">
          An unexpected error occurred. Unsaved changes are lost, but your device was not touched.
          Please refresh the page.
        </div>

        <div className="flex gap-2">
          <Button onClick={() => window.location.reload()}>Refresh Page</Button>
        </div>
      </div>
    </div>
  );
}

export default ErrorFallback;
