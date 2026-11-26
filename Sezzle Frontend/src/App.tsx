import { Calculator } from "./components/Calculator";

export default function App() {
  return (
    <div className="app">
      <div className="app__backdrop" aria-hidden="true" />

      <header className="app__header">
        <div className="brand">
          <span className="brand__mark" aria-hidden="true">
            =
          </span>
          <div>
            <p className="brand__eyebrow">Sezzle</p>
            <h1 className="brand__title">Calculator</h1>
          </div>
        </div>
        <p className="app__tagline">
          Clean arithmetic, powered by the calculation API.
        </p>
      </header>

      <main className="app__main">
        <Calculator />
      </main>

      <footer className="app__footer">
        <span>Basic &amp; advanced operations</span>
        <span className="app__footer-dot" aria-hidden="true" />
        <span>Responsive &amp; keyboard friendly</span>
      </footer>
    </div>
  );
}
