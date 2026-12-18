import Link from "next/link";

export default function NotFound() {
  return (
    <div className="site-wrap page-pad">
      <h1>Page not found</h1>
      <p><Link href="/">Back to the homepage</Link></p>
    </div>
  );
}
