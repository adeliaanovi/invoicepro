
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  ACCENT_PRESETS,
  useTheme,
} from "../context/ThemeContext.jsx";

const DEFAULT_ACCENT = "#17335E";

export default function AppearanceSettings() {

  const { i18n } = useTranslation();

const currentLanguage = i18n.resolvedLanguage || "id";

function changeLanguage(language) {
  if (language !== "id" && language !== "en") return;

  i18n.changeLanguage(language);
}

  const {
    mode,
    accent,
    setMode,
    setAccent,
    resetTheme,
  } = useTheme();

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
    setPendingAccent(color.toUpperCase());
    setHex(color.toUpperCase());
    setError("");
  }

  function applyColor(value = hex) {
    const input = value.trim();
    const normalized = input.startsWith("#")
      ? input
      : `#${input}`;

    if (!/^#[0-9a-fA-F]{6}$/.test(normalized)) {
      setError("Kode warna tidak valid. Contoh: #17335E");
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
    <main className="appearance-page">
      <header className="appearance-header">
        <p className="appearance-eyebrow">PERSONALISASI</p>
        <h1 className="appearance-title">Tampilan</h1>
        <p className="appearance-description">
          Sesuaikan warna aplikasi agar sesuai dengan gaya kerjamu.
        </p>
      </header>

      {/* MODE TAMPILAN */}
      <section className="appearance-card">
        <div className="appearance-section-heading">
          <div>
            <h2>Mode tampilan</h2>
            <p>Pilih tampilan terang atau gelap.</p>
          </div>

          <span className="appearance-section-icon" aria-hidden="true">
            {isDark ? "☾" : "☀"}
          </span>
        </div>

        <div className="appearance-mode-options">
          <button
            type="button"
            className={`appearance-mode-option ${
              !isDark ? "selected" : ""
            }`}
            onClick={() => setMode("light")}
            aria-pressed={!isDark}
          >
            <span className="mode-swatch light-swatch">
              <span />
              <span />
              <span />
            </span>
            <span>Light Mode</span>
          </button>

          <button
            type="button"
            className={`appearance-mode-option ${
              isDark ? "selected" : ""
            }`}
            onClick={() => setMode("dark")}
            aria-pressed={isDark}
          >
            <span className="mode-swatch dark-swatch">
              <span />
              <span />
              <span />
            </span>
            <span>Dark Mode</span>
          </button>
        </div>
      </section>

      {/* WARNA TEMA */}
      <section className="appearance-card">
        <div className="appearance-section-heading">
          <div>
            <h2>Warna tema</h2>
            <p>
              Pilih warna utama untuk menu aktif, tombol, dan aksen aplikasi.
            </p>
          </div>
        </div>

        <div className="appearance-preset-grid">
          {ACCENT_PRESETS.map((preset) => {
            const selected =
              pendingAccent.toUpperCase() ===
              preset.value.toUpperCase();

            return (
              <button
                type="button"
                key={preset.value}
                className={`appearance-preset ${
                  selected ? "selected" : ""
                }`}
                onClick={() => choosePreset(preset.value)}
                aria-pressed={selected}
              >
                <span
                  className="appearance-color-dot"
                  style={{ backgroundColor: preset.value }}
                >
                  {selected ? "✓" : ""}
                </span>

                <span>{preset.name}</span>

                {selected && (
                  <span className="appearance-selected-label">
                    Dipilih
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* WARNA CUSTOM */}
        <div className="appearance-custom-color">
          <div className="appearance-custom-heading">
            <div>
              <h3>Warna custom</h3>
              <p>Gunakan warna pilihanmu sendiri.</p>
            </div>

            <label
              className="appearance-color-picker"
              style={{ backgroundColor: pendingAccent }}
              title="Pilih warna custom"
            >
              <input
                type="color"
                value={pendingAccent}
                aria-label="Pilih warna custom"
                onChange={(event) => {
                  const color =
                    event.target.value.toUpperCase();

                  setPendingAccent(color);
                  setHex(color);
                  setError("");
                }}
              />
              <span aria-hidden="true">✎</span>
            </label>
          </div>

          <div className="appearance-hex-row">
            <label htmlFor="custom-accent-hex">Kode HEX</label>

            <div className="appearance-hex-input-wrap">
              <input
                id="custom-accent-hex"
                type="text"
                value={hex}
                onChange={(event) => {
                  const value = event.target.value;
                  setHex(value);

                  const normalized = value.startsWith("#")
                    ? value
                    : `#${value}`;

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
              />
            </div>

            <button
              type="button"
              className="appearance-apply-button"
              onClick={() => applyColor(hex)}
              style={{
                backgroundColor: "var(--app-accent)",
                color: "var(--app-accent-contrast)",
              }}
            >
              Terapkan
            </button>
          </div>

          {error && (
            <p className="appearance-error" role="alert">
              {error}
            </p>
          )}
        </div>
      </section>

      {/* LANGUAGE SETTINGS */}
<section className="appearance-card">
  <div className="appearance-section-heading">
    <div>
      <h2>
        {currentLanguage === "en" ? "Language" : "Bahasa"}
      </h2>

      <p>
        {currentLanguage === "en"
          ? "Choose the language used in InvoicePro."
          : "Pilih bahasa yang digunakan di InvoicePro."}
      </p>
    </div>

    <span
      className="appearance-section-icon"
      aria-hidden="true"
    >
      🌐
    </span>
  </div>

  <div className="appearance-mode-options">
    <button
      type="button"
      className={`appearance-mode-option ${
        currentLanguage === "id" ? "selected" : ""
      }`}
      onClick={() => changeLanguage("id")}
      aria-pressed={currentLanguage === "id"}
    >
      <span className="text-xl">🇮🇩</span>

      <span>Bahasa Indonesia</span>

      {currentLanguage === "id" && (
        <span className="ml-auto font-bold">✓</span>
      )}
    </button>

    <button
      type="button"
      className={`appearance-mode-option ${
        currentLanguage === "en" ? "selected" : ""
      }`}
      onClick={() => changeLanguage("en")}
      aria-pressed={currentLanguage === "en"}
    >
      <span className="text-xl">🇬🇧</span>

      <span>English</span>

      {currentLanguage === "en" && (
        <span className="ml-auto font-bold">✓</span>
      )}
    </button>
  </div>
</section>

      {/* RESET */}
      <div className="appearance-footer">
        <p>
          Pengaturan warna tersimpan otomatis setelah diterapkan.
        </p>

        <button
          type="button"
          className="appearance-reset-button"
          onClick={handleReset}
        >
          Reset ke default
        </button>
      </div>
    </main>
  );
}
