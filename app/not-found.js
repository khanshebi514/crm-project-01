import Link from "next/link";

export default function NotFound() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center p-6">
      <div className="sai-card w-full max-w-md text-center">
        <p className="text-4xl">🔍</p>

        <h2 className="mt-3 text-lg font-semibold text-text-primary">
          Page not found
        </h2>

        <p className="mt-2 text-sm text-text-secondary">
          The page or record you are looking for does not exist — it may
          have been deleted, or the link may be wrong.
        </p>

        <div className="mt-5 flex flex-wrap justify-center gap-2">
          <Link
            href="/dashboard"
            className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"
          >
            Go to Dashboard
          </Link>

          <Link
            href="/"
            className="rounded-md border border-border px-4 py-2 text-sm font-medium"
          >
            Home
          </Link>
        </div>
      </div>
    </div>
  );
}
