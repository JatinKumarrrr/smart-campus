// Plain catch-all for unknown URLs. P0-T5 styles it.
export default function NotFoundPage() {
  return (
    <main>
      <h1>Page not found</h1>
      <p>
        <a href="/">Go to the home page</a>
      </p>
    </main>
  );
}
