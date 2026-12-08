import { Link } from "react-router-dom";
import { Icon } from "@/ui/components/Icon";

export function NotFoundPage() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-surface px-4 text-center text-on-surface">
      <span className="flex size-16 items-center justify-center rounded-3xl bg-primary-container text-on-primary-container">
        <Icon name="search_off" size={32} />
      </span>
      <h1 className="font-display text-3xl font-bold">Page not found</h1>
      <p className="max-w-sm text-sm text-on-surface-variant">
        The page you are looking for does not exist or has moved.
      </p>
      <Link
        to="/"
        className="rounded-full bg-primary px-5 py-2.5 text-sm font-bold text-on-primary"
      >
        Back home
      </Link>
    </div>
  );
}
