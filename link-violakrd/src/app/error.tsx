"use client";

/**
 * Rendered when a page throws. Without this, visitors get an unstyled
 * Next.js stack trace if anything goes wrong — most likely a database blip.
 */
export default function GlobalError({ reset }: { error: Error; reset: () => void }) {
  return (
    <html lang="en">
      <body>
        <main className="login-page">
          <section className="login-box">
            <h1>Something went wrong</h1>
            <p>We could not load this page. This is usually temporary — try again in a moment.</p>
            <button onClick={reset}>Try again</button>
          </section>
        </main>
      </body>
    </html>
  );
}
