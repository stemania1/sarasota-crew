"use client";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="site-wrap page-pad">
      <h1>Something went wrong</h1>
      <p>The page could not be loaded. Try again, and if it keeps happening the staff inbox still works by phone.</p>
      <button className="btn-navy" type="button" onClick={reset}>Try again</button>
    </div>
  );
}
