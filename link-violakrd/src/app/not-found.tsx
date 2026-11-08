import Link from "next/link";

export default function NotFound() {
  return (
    <main className="login-page">
      <section className="login-box">
        <h1>Page not found</h1>
        <p>That address does not exist. The link you are after may have moved.</p>
        <Link className="login-back" href="/">Go to the profile</Link>
      </section>
    </main>
  );
}
