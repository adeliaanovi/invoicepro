import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { ACCENT_PRESETS, useTheme } from "../context/ThemeContext.jsx";

const DEFAULT_ACCENT = "#17335E";

export default function AppearanceSettings() {
  const { t, i18n } = useTranslation();

  const currentLanguage = i18n.resolvedLanguage || i18n.language || "id";

  function changeLanguage(language) {
    if (language !== "id" && language !== "en") return;
    i18n.changeLanguage(language);
  }

  const { mode, accent, setMode, setAccent, resetTheme } = useTheme();

  // Warna yang sudah diterapkan oleh aplikasi.
  const [hex, setHex] = useState(accent);

  // Warna yang sedang dipilih, tetapi belum diterapkan.
  const [pendingAccent, setPendingAccent] = useState(accent);

  const [error, setError] = useState("");
  const isDark = mode === "dark";

  // Sinkronkan jika warna berubah dari luar halaman ini.
  useEffect(() => {
    setHex(accent);
    setPendingAccent(accent);
  }, [accent]);

  function choosePreset(color) {
    const normalized = color.toUpperCase();
    setPendingAccent(normalized);
    setHex(normalized);
    setError("");
  }

  function applyColor(value = hex) {
    const input = value.trim();
    const normalized = input.startsWith("#") ? input : `#${input}`;

    if (!/^#[0-9a-fA-F]{6}$/.test(normalized)) {
      setError(t("appearanceInvalidHex"));
      return;
    }

    const color = normalized.toUpperCase();

    setAccent(color);
    setPendingAccent(color);
    setHex(color);
    setError("");
  }

  function handleReset() {
    resetTheme();
    setHex(DEFAULT_ACCENT);
    setPendingAccent(DEFAULT_ACCENT);
    setError("");
  }

  return (
    <main className="w-full min-w-0 space-y-6 pb-8">
      <style>{`
        @keyframes appRise {
          from {
            opacity: 0;
            transform: translateY(10px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        .app-rise {
          animation: appRise 0.34s cubic-bezier(0.22, 1, 0.36, 1) both;
        }
      `}</style>

      {/* PAGE HEADER */}
      <header className="app-rise relative overflow-hidden rounded-3xl border border-[var(--app-border)] bg-[var(--app-surface)] p-6 shadow-xs">
        <div className="pointer-events-none absolute -right-12 -top-12 h-36 w-36 rounded-full bg-[var(--app-accent-soft)] opacity-75 blur-2xl" />

        <div className="relative">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--app-accent-soft)] px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[var(--app-effective-accent)]">
            <PaletteBadgeIcon />
            {t("appearanceEyebrow")}
          </span>

          <h1 className="mt-2.5 text-2xl font-bold tracking-tight text-[var(--app-text)]">
            {t("appearanceTitle")}
          </h1>

          <p className="mt-1 text-sm text-[var(--app-text-secondary)]">
            {t("appearancePageDescription")}
          </p>
        </div>
      </header>

      {/* DISPLAY MODE & LANGUAGE GRID */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* MODE TAMPILAN */}
        <section
          style={{ animationDelay: "50ms" }}
          className="app-rise rounded-3xl border border-[var(--app-border)] bg-[var(--app-surface)] p-6 shadow-xs"
        >
          <div className="flex items-start justify-between gap-3 border-b border-[var(--app-border)] pb-4">
            <div>
              <h2 className="text-base font-bold text-[var(--app-text)]">
                {t("appearanceDisplayMode")}
              </h2>
              <p className="mt-0.5 text-xs text-[var(--app-text-secondary)]">
                {t("appearanceDisplayModeDescription")}
              </p>
            </div>

            <span
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--app-accent-soft)] text-base text-[var(--app-effective-accent)]"
              aria-hidden="true"
            >
              {isDark ? "☾" : "☀"}
            </span>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => setMode("light")}
              aria-pressed={!isDark}
              className={`group flex cursor-pointer items-center gap-3.5 rounded-2xl border p-4 text-left transition-all duration-200 ${
                !isDark
                  ? "border-[var(--app-effective-accent)] bg-[var(--app-accent-soft)]/35 ring-2 ring-[var(--app-accent-soft)]"
                  : "border-[var(--app-border)] bg-[var(--app-surface)] hover:border-[var(--app-effective-accent)]/45 hover:bg-[var(--app-hover)]/60"
              }`}
            >
              <span className="flex h-11 w-14 shrink-0 flex-col justify-between overflow-hidden rounded-xl border border-slate-200 bg-white p-1.5 shadow-2xs">
                <span className="h-1.5 w-6 rounded-full bg-slate-200" />
                <span className="h-1.5 w-9 rounded-full bg-slate-100" />
                <span className="h-1.5 w-5 rounded-full bg-[var(--app-effective-accent)]/70" />
              </span>

              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold text-[var(--app-text)]">
                  {t("appearanceLightMode")}
                </p>
                {!isDark && (
                  <p className="mt-0.5 text-[11px] font-semibold text-[var(--app-effective-accent)]">
                    ✓ {t("appearanceSelected")}
                  </p>
                )}
              </div>
            </button>

            <button
              type="button"
              onClick={() => setMode("dark")}
              aria-pressed={isDark}
              className={`group flex cursor-pointer items-center gap-3.5 rounded-2xl border p-4 text-left transition-all duration-200 ${
                isDark
                  ? "border-[var(--app-effective-accent)] bg-[var(--app-accent-soft)]/35 ring-2 ring-[var(--app-accent-soft)]"
                  : "border-[var(--app-border)] bg-[var(--app-surface)] hover:border-[var(--app-effective-accent)]/45 hover:bg-[var(--app-hover)]/60"
              }`}
            >
              <span className="flex h-11 w-14 shrink-0 flex-col justify-between overflow-hidden rounded-xl border border-slate-700 bg-slate-900 p-1.5 shadow-2xs">
                <span className="h-1.5 w-6 rounded-full bg-slate-700" />
                <span className="h-1.5 w-9 rounded-full bg-slate-800" />
                <span className="h-1.5 w-5 rounded-full bg-[var(--app-effective-accent)]" />
              </span>

              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold text-[var(--app-text)]">
                  {t("appearanceDarkMode")}
                </p>
                {isDark && (
                  <p className="mt-0.5 text-[11px] font-semibold text-[var(--app-effective-accent)]">
                    ✓ {t("appearanceSelected")}
                  </p>
                )}
              </div>
            </button>
          </div>
        </section>

        {/* LANGUAGE SETTINGS */}
        <section
          style={{ animationDelay: "90ms" }}
          className="app-rise rounded-3xl border border-[var(--app-border)] bg-[var(--app-surface)] p-6 shadow-xs"
        >
          <div className="flex items-start justify-between gap-3 border-b border-[var(--app-border)] pb-4">
            <div>
              <h2 className="text-base font-bold text-[var(--app-text)]">
                {t("appearanceLanguageTitle")}
              </h2>
              <p className="mt-0.5 text-xs text-[var(--app-text-secondary)]">
                {t("appearanceLanguageDescription")}
              </p>
            </div>

            <span
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--app-accent-soft)] text-base text-[var(--app-effective-accent)]"
              aria-hidden="true"
            >
              🌐
            </span>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => changeLanguage("id")}
              aria-pressed={currentLanguage.startsWith("id")}
              className={`flex cursor-pointer items-center gap-3 rounded-2xl border p-4 text-left transition-all duration-200 ${
                currentLanguage.startsWith("id")
                  ? "border-[var(--app-effective-accent)] bg-[var(--app-accent-soft)]/35 ring-2 ring-[var(--app-accent-soft)]"
                  : "border-[var(--app-border)] bg-[var(--app-surface)] hover:border-[var(--app-effective-accent)]/45 hover:bg-[var(--app-hover)]/60"
              }`}
            >
              <span className="text-xl" aria-hidden="true">
                🇮🇩
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold text-[var(--app-text)]">
                  Bahasa Indonesia
                </p>
                {currentLanguage.startsWith("id") && (
                  <p className="mt-0.5 text-[11px] font-semibold text-[var(--app-effective-accent)]">
                    ✓ {t("appearanceSelected")}
                  </p>
                )}
              </div>
            </button>

            <button
              type="button"
              onClick={() => changeLanguage("en")}
              aria-pressed={currentLanguage.startsWith("en")}
              className={`flex cursor-pointer items-center gap-3 rounded-2xl border p-4 text-left transition-all duration-200 ${
                currentLanguage.startsWith("en")
                  ? "border-[var(--app-effective-accent)] bg-[var(--app-accent-soft)]/35 ring-2 ring-[var(--app-accent-soft)]"
                  : "border-[var(--app-border)] bg-[var(--app-surface)] hover:border-[var(--app-effective-accent)]/45 hover:bg-[var(--app-hover)]/60"
              }`}
            >
              <span className="text-xl" aria-hidden="true">
                🇬🇧
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold text-[var(--app-text)]">
                  English
                </p>
                {currentLanguage.startsWith("en") && (
                  <p className="mt-0.5 text-[11px] font-semibold text-[var(--app-effective-accent)]">
                    ✓ {t("appearanceSelected")}
                  </p>
                )}
              </div>
            </button>
          </div>
        </section>
      </div>

      {/* WARNA TEMA */}
      <section
        style={{ animationDelay: "130ms" }}
        className="app-rise rounded-3xl border border-[var(--app-border)] bg-[var(--app-surface)] p-6 shadow-xs"
      >
        <div className="border-b border-[var(--app-border)] pb-4">
          <h2 className="text-base font-bold text-[var(--app-text)]">
            {t("appearanceThemeColor")}
          </h2>
          <p className="mt-0.5 text-xs text-[var(--app-text-secondary)]">
            {t("appearanceThemeColorDescription")}
          </p>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
          {ACCENT_PRESETS.map((preset) => {
            const selected =
              pendingAccent.toUpperCase() === preset.value.toUpperCase();

            return (
              <button
                type="button"
                key={preset.value}
                onClick={() => choosePreset(preset.value)}
                aria-pressed={selected}
                className={`flex cursor-pointer items-center gap-2.5 rounded-2xl border p-3 text-left transition-all duration-200 ${
                  selected
                    ? "border-[var(--app-effective-accent)] bg-[var(--app-accent-soft)]/40 ring-2 ring-[var(--app-accent-soft)]"
                    : "border-[var(--app-border)] bg-[var(--app-surface)] hover:-translate-y-0.5 hover:border-[var(--app-effective-accent)]/40 hover:bg-[var(--app-hover)]/50"
                }`}
              >
                <span
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white shadow-2xs"
                  style={{ backgroundColor: preset.value }}
                >
                  {selected ? "✓" : ""}
                </span>

                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-bold text-[var(--app-text)]">
                    {preset.name}
                  </p>
                  {selected && (
                    <p className="truncate text-[10px] font-semibold text-[var(--app-effective-accent)]">
                      {t("appearanceSelected")}
                    </p>
                  )}
                </div>
              </button>
            );
          })}
        </div>

        {/* WARNA CUSTOM */}
        <div className="mt-6 rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)]/60 p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-[var(--app-text)]">
                {t("appearanceCustomColor")}
              </h3>
              <p className="mt-0.5 text-xs text-[var(--app-text-secondary)]">
                {t("appearanceCustomColorDescription")}
              </p>
            </div>

            <label
              className="relative flex h-11 w-11 cursor-pointer items-center justify-center rounded-2xl border border-[var(--app-border)] text-sm font-bold text-white shadow-sm transition hover:scale-105"
              style={{ backgroundColor: pendingAccent }}
              title={t("appearancePickCustomColor")}
            >
              <input
                type="color"
                value={pendingAccent}
                aria-label={t("appearancePickCustomColor")}
                onChange={(event) => {
                  const color = event.target.value.toUpperCase();
                  setPendingAccent(color);
                  setHex(color);
                  setError("");
                }}
                className="sr-only"
              />
              <span aria-hidden="true">✎</span>
            </label>
          </div>

          <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center">
            <label
              htmlFor="custom-accent-hex"
              className="shrink-0 text-xs font-semibold text-[var(--app-text)]"
            >
              {t("appearanceHexCode")}
            </label>

            <div className="flex-1 sm:max-w-xs">
              <input
                id="custom-accent-hex"
                type="text"
                value={hex}
                onChange={(event) => {
                  const value = event.target.value;
                  setHex(value);

                  const normalized = value.startsWith("#") ? value : `#${value}`;

                  if (/^#[0-9a-fA-F]{6}$/.test(normalized)) {
                    setPendingAccent(normalized.toUpperCase());
                  }

                  setError("");
                }}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    applyColor(hex);
                  }
                }}
                placeholder="#17335E"
                maxLength={7}
                autoComplete="off"
                spellCheck={false}
                aria-invalid={Boolean(error)}
                className="h-10 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] px-3.5 font-mono text-sm text-[var(--app-text)] uppercase outline-none transition hover:border-[var(--app-effective-accent)] focus:border-[var(--app-effective-accent)] focus:ring-4 focus:ring-[var(--app-accent-soft)]"
              />
            </div>

            <button
              type="button"
              onClick={() => applyColor(hex)}
              style={{
                backgroundColor: "var(--app-accent)",
                color: "var(--app-accent-contrast)",
              }}
              className="inline-flex h-10 cursor-pointer items-center justify-center rounded-xl px-5 text-xs font-semibold shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:opacity-95 active:translate-y-0 sm:text-sm"
            >
              {t("appearanceApply")}
            </button>
          </div>

          {error && (
            <p
              className="mt-2.5 text-xs font-semibold text-red-600 dark:text-red-400"
              role="alert"
            >
              {error}
            </p>
          )}
        </div>
      </section>

      {/* RESET FOOTER */}
      <footer
        style={{ animationDelay: "170ms" }}
        className="app-rise flex flex-col justify-between gap-3 rounded-3xl border border-[var(--app-border)] bg-[var(--app-surface)] px-6 py-4 shadow-xs sm:flex-row sm:items-center"
      >
        <p className="text-xs text-[var(--app-text-secondary)]">
          {t("appearanceAutoSave")}
        </p>

        <button
          type="button"
          onClick={handleReset}
          className="cursor-pointer self-start rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] px-4 py-2 text-xs font-semibold text-[var(--app-text)] transition hover:bg-[var(--app-hover)] sm:self-center"
        >
          {t("appearanceReset")}
        </button>
      </footer>
    </main>
  );
}

function PaletteBadgeIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-3.5 w-3.5"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="13.5" cy="6.5" r=".5" fill="currentColor" />
      <circle cx="17.5" cy="10.5" r=".5" fill="currentColor" />
      <circle cx="8.5" cy="7.5" r=".5" fill="currentColor" />
      <circle cx="6.5" cy="12.5" r=".5" fill="currentColor" />
      <path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.555-2.503 5.555-5.554C21.965 6.012 17.461 2 12 2Z" />
    </svg>
  );
}