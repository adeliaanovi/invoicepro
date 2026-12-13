import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useAuth } from "../../context/AuthContext";
import UpgradeModal from "../../components/UpgradeModal";

import {
  TEMPLATES,
  CATEGORIES,
  InvoiceTemplatePreview,
  buildTemplateConfig,
} from "../../components/invoice/TemplateStep";

export default function Templates() {
  const navigate = useNavigate();
  const { i18n } = useTranslation();

  const isEnglish =
    i18n.resolvedLanguage === "en" ||
    i18n.language?.startsWith("en");

  const text = {
    eyebrow: isEnglish ? "INVOICE DESIGN" : "DESAIN INVOICE",
    title: isEnglish ? "Templates" : "Template",
    subtitle: isEnglish
      ? "Choose an invoice design that suits your business needs."
      : "Pilih desain invoice yang sesuai dengan kebutuhan bisnismu.",
    available: isEnglish ? "Templates available" : "Template tersedia",
    searchLabel: isEnglish
      ? "Search and filter templates"
      : "Cari dan filter template",
    searchPlaceholder: isEnglish
      ? "Search template name or description..."
      : "Cari nama atau deskripsi template...",
    searchAria: isEnglish ? "Search templates" : "Cari template",
    clearSearch: isEnglish ? "Clear search" : "Hapus pencarian",
    categories: isEnglish ? "Template categories" : "Kategori template",
    showing: isEnglish ? "Showing" : "Menampilkan",
    template: isEnglish ? "template" : "template",
    templates: isEnglish ? "templates" : "template",
    for: isEnglish ? "for" : "untuk",
    preview: isEnglish ? "Preview" : "Pratinjau",
    select: isEnglish ? "Use template" : "Pilih",
    notFound: isEnglish
      ? "No templates found"
      : "Template tidak ditemukan",
    notFoundDescription: isEnglish
      ? "Try another keyword or choose a different category."
      : "Coba kata kunci lain atau pilih kategori yang berbeda.",
    reset: isEnglish ? "Reset filters" : "Reset filter",
    previewEyebrow: isEnglish
      ? "TEMPLATE PREVIEW"
      : "PRATINJAU TEMPLATE",
    closePreview: isEnglish ? "Close preview" : "Tutup pratinjau",
    close: isEnglish ? "Close" : "Tutup",
    useTemplate: isEnglish ? "Use Template" : "Gunakan Template",
    all: isEnglish ? "All" : "Semua",
    free: isEnglish ? "FREE" : "GRATIS",
    pro: "PRO",
  };

  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");
  const [selectedTemplate, setSelectedTemplate] = useState(null);
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);

  const { user } = useAuth();

  const isProUser = Boolean(
    user?.role === "admin" ||
      user?.subscription?.plan?.slug === "pro" ||
      user?.subscription?.plan?.features?.all_templates
  );

  const filteredTemplates = useMemo(() => {
    const keyword = search.trim().toLowerCase();

    return TEMPLATES.filter((template) => {
      const matchCategory =
        category === "All" || template.category === category;

      const matchSearch =
        !keyword ||
        template.name?.toLowerCase().includes(keyword) ||
        template.description?.toLowerCase().includes(keyword);

      return matchCategory && matchSearch;
    });
  }, [search, category]);

  function getPreviewConfig(template) {
    return buildTemplateConfig(template);
  }

  function useTemplate() {
    if (!selectedTemplate) return;

    if (selectedTemplate.id > 2 && !isProUser) {
      setShowUpgradeModal(true);
      return;
    }

    navigate("/invoices/create", {
      state: {
        templateId: selectedTemplate.id,
      },
    });
  }

  useEffect(() => {
    if (!selectedTemplate) return undefined;

    function handleKeyDown(event) {
      if (event.key === "Escape") {
        setSelectedTemplate(null);
      }
    }

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [selectedTemplate]);

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6">
      <style>{`
        @keyframes tplFadeUp {
          from {
            opacity: 0;
            transform: translateY(10px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        @keyframes tplCardFade {
          from {
            opacity: 0;
            transform: translateY(14px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        @keyframes tplModalZoom {
          from {
            opacity: 0;
            transform: scale(0.97) translateY(8px);
          }
          to {
            opacity: 1;
            transform: scale(1) translateY(0);
          }
        }

        .tpl-fade-up {
          animation: tplFadeUp 0.34s cubic-bezier(0.22, 1, 0.36, 1) both;
        }

        .tpl-card-fade {
          animation: tplCardFade 0.36s cubic-bezier(0.22, 1, 0.36, 1) both;
        }

        .tpl-modal-zoom {
          animation: tplModalZoom 0.22s cubic-bezier(0.22, 1, 0.36, 1) both;
        }
      `}</style>

      {/* HEADER */}
      <header className="tpl-fade-up flex flex-col justify-between gap-4 rounded-3xl border border-[var(--app-border)] bg-[var(--app-surface)] p-6 shadow-xs sm:flex-row sm:items-center">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--app-accent-soft)] px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[var(--app-effective-accent)]">
            <LayoutGridIcon />
            {text.eyebrow}
          </span>

          <h1 className="mt-2.5 text-2xl font-bold tracking-tight text-[var(--app-text)]">
            {text.title}
          </h1>

          <p className="mt-1 text-sm text-[var(--app-text-secondary)]">
            {text.subtitle}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-3 self-start rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)]/60 px-4 py-3 sm:self-center">
          <span className="text-2xl font-bold text-[var(--app-effective-accent)] tabular-nums">
            {filteredTemplates.length}
          </span>
          <span className="text-xs font-medium text-[var(--app-text-secondary)]">
            {text.available}
          </span>
        </div>
      </header>

      {/* TOOLBAR: SEARCH & CATEGORIES */}
      <section
        style={{ animationDelay: "60ms" }}
        className="tpl-fade-up flex flex-col gap-3 rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface)] p-4 shadow-xs lg:flex-row lg:items-center lg:justify-between"
        aria-label={text.searchLabel}
      >
        <div className="relative w-full lg:max-w-sm">
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--app-text-secondary)]"
          >
            <circle cx="10.8" cy="10.8" r="6.8" />
            <path d="m16 16 4.2 4.2" strokeLinecap="round" />
          </svg>

          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={text.searchPlaceholder}
            aria-label={text.searchAria}
            className="h-10 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] pl-10 pr-9 text-sm text-[var(--app-text)] outline-none transition placeholder:text-[var(--app-text-secondary)] hover:border-[var(--app-effective-accent)] focus:border-[var(--app-effective-accent)] focus:ring-4 focus:ring-[var(--app-accent-soft)]"
          />

          {search && (
            <button
              type="button"
              onClick={() => setSearch("")}
              className="absolute right-2.5 top-1/2 flex h-6 w-6 -translate-y-1/2 cursor-pointer items-center justify-center rounded-lg text-base text-[var(--app-text-secondary)] transition hover:bg-[var(--app-hover)] hover:text-[var(--app-text)]"
              aria-label={text.clearSearch}
            >
              ×
            </button>
          )}
        </div>

        <div
          className="flex flex-wrap items-center gap-1.5"
          role="group"
          aria-label={text.categories}
        >
          {CATEGORIES.map((item) => {
            const isActive = category === item;
            const categoryLabel = item === "All" ? text.all : item;

            return (
              <button
                key={item}
                type="button"
                onClick={() => setCategory(item)}
                aria-pressed={isActive}
                className={`cursor-pointer rounded-xl px-3.5 py-2 text-xs font-semibold transition-all duration-200 ${
                  isActive
                    ? "bg-[var(--app-effective-accent)] text-[var(--app-accent-contrast)] shadow-xs"
                    : "text-[var(--app-text-secondary)] hover:bg-[var(--app-hover)] hover:text-[var(--app-text)]"
                }`}
              >
                {categoryLabel}
              </button>
            );
          })}
        </div>
      </section>

      {/* RESULTS COUNT */}
      <div
        style={{ animationDelay: "100ms" }}
        className="tpl-fade-up flex items-center justify-between px-1 text-xs text-[var(--app-text-secondary)]"
      >
        <p className="tabular-nums">
          {text.showing}{" "}
          <strong className="font-semibold text-[var(--app-text)]">
            {filteredTemplates.length}
          </strong>{" "}
          {filteredTemplates.length === 1 ? text.template : text.templates}
          {search.trim() ? (
            <>
              {" "}
              {text.for}{" "}
              <strong className="font-semibold text-[var(--app-text)]">
                “{search.trim()}”
              </strong>
            </>
          ) : null}
        </p>
      </div>

      {/* TEMPLATE GRID */}
      {filteredTemplates.length > 0 ? (
        <section
          className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3"
          aria-label={text.title}
        >
          {filteredTemplates.map((template, index) => {
            const isProTemplate = template.id > 2;

            return (
              <button
                key={template.id}
                type="button"
                onClick={() => setSelectedTemplate(template)}
                style={{
                  animationDelay: `${Math.min(index, 8) * 45}ms`,
                }}
                className="tpl-card-fade group flex cursor-pointer flex-col overflow-hidden rounded-3xl border border-[var(--app-border)] bg-[var(--app-surface)] text-left shadow-xs transition-all duration-300 hover:-translate-y-1 hover:border-[var(--app-effective-accent)]/60 hover:shadow-lg"
                aria-label={`${text.preview} ${template.name}`}
              >
                {/* PREVIEW STAGE */}
                <div className="relative flex h-52 w-full items-center justify-center overflow-hidden border-b border-[var(--app-border)] bg-[var(--app-surface-secondary)]/75 p-4">
                  <div className="pointer-events-none relative h-[136px] w-[152px] shrink-0 overflow-hidden rounded-lg border border-slate-200/80 bg-white shadow-md transition-transform duration-300 ease-out group-hover:scale-[1.03]">
                    <div className="w-[794px] origin-top-left scale-[0.192]">
                      <InvoiceTemplatePreview
                        template={template}
                        config={getPreviewConfig(template)}
                      />
                    </div>
                  </div>

                  {/* Badge FREE / PRO */}
                  <span
                    className={`absolute top-3.5 left-3.5 rounded-full px-2.5 py-0.5 text-[10px] font-bold tracking-wider shadow-xs ${
                      isProTemplate
                        ? "bg-amber-500 text-white"
                        : "bg-emerald-600 text-white"
                    }`}
                  >
                    {isProTemplate ? text.pro : text.free}
                  </span>

                  {/* Hover Action Pill */}
                  <span className="absolute right-3.5 bottom-3.5 inline-flex translate-y-1 items-center gap-1.5 rounded-xl bg-[var(--app-effective-accent)] px-3 py-1.5 text-xs font-semibold text-[var(--app-accent-contrast)] opacity-0 shadow-md transition-all duration-200 group-hover:translate-y-0 group-hover:opacity-100">
                    <EyeIcon />
                    {text.preview}
                  </span>
                </div>

                {/* INFO */}
                <div className="flex flex-1 flex-col justify-between p-5">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="truncate text-base font-bold text-[var(--app-text)] transition-colors group-hover:text-[var(--app-effective-accent)]">
                        {template.name}
                      </h2>

                      <span className="shrink-0 font-mono text-xs font-medium text-[var(--app-text-secondary)] tabular-nums">
                        #{String(template.id).padStart(2, "0")}
                      </span>
                    </div>

                    <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-[var(--app-text-secondary)]">
                      {template.description}
                    </p>
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-[var(--app-border)]/70 pt-3.5">
                    <span className="rounded-lg bg-[var(--app-surface-secondary)] px-2.5 py-1 text-[11px] font-medium text-[var(--app-text-secondary)]">
                      {template.category === "All"
                        ? text.all
                        : template.category}
                    </span>

                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--app-effective-accent)] transition-transform duration-200 group-hover:translate-x-0.5">
                      {text.select}
                      <span aria-hidden="true">→</span>
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </section>
      ) : (
        <section className="tpl-fade-up rounded-3xl border border-[var(--app-border)] bg-[var(--app-surface)] px-6 py-16 text-center shadow-xs">
          <div
            className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--app-accent-soft)] text-[var(--app-effective-accent)]"
            aria-hidden="true"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              className="h-5 w-5"
            >
              <circle cx="10.8" cy="10.8" r="6.8" />
              <path d="m16 16 4.2 4.2" strokeLinecap="round" />
            </svg>
          </div>

          <h2 className="mt-4 text-base font-bold text-[var(--app-text)]">
            {text.notFound}
          </h2>

          <p className="mx-auto mt-1 max-w-sm text-xs text-[var(--app-text-secondary)]">
            {text.notFoundDescription}
          </p>

          <button
            type="button"
            onClick={() => {
              setSearch("");
              setCategory("All");
            }}
            className="mt-5 inline-flex cursor-pointer items-center justify-center rounded-xl bg-[var(--app-effective-accent)] px-4 py-2 text-xs font-semibold text-[var(--app-accent-contrast)] shadow-xs transition hover:opacity-95"
          >
            {text.reset}
          </button>
        </section>
      )}

      {/* PREVIEW MODAL */}
      {selectedTemplate && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-xs"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setSelectedTemplate(null);
            }
          }}
        >
          <section
            className="tpl-modal-zoom flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl border border-[var(--app-border)] bg-[var(--app-surface)] shadow-2xl"
            role="dialog"
            aria-modal="true"
            aria-labelledby="templates-modal-title"
          >
            {/* MODAL HEADER */}
            <header className="flex items-start justify-between gap-4 border-b border-[var(--app-border)] px-6 py-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center rounded-full bg-[var(--app-accent-soft)] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[var(--app-effective-accent)]">
                    {text.previewEyebrow}
                  </span>

                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold text-white ${
                      selectedTemplate.id > 2
                        ? "bg-amber-500"
                        : "bg-emerald-600"
                    }`}
                  >
                    {selectedTemplate.id > 2 ? text.pro : text.free}
                  </span>
                </div>

                <h2
                  id="templates-modal-title"
                  className="mt-1.5 text-lg font-bold text-[var(--app-text)]"
                >
                  {selectedTemplate.name}
                </h2>

                <p className="mt-0.5 text-xs text-[var(--app-text-secondary)]">
                  {selectedTemplate.category}
                  {" · "}
                  {selectedTemplate.description}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setSelectedTemplate(null)}
                className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] text-lg text-[var(--app-text-secondary)] transition hover:bg-[var(--app-hover)] hover:text-[var(--app-text)]"
                aria-label={text.closePreview}
              >
                ×
              </button>
            </header>

            {/* MODAL PREVIEW STAGE */}
            <div className="flex-1 overflow-auto bg-[var(--app-surface-secondary)]/80 p-6">
              <div className="mx-auto w-full max-w-[680px] overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-md">
                <InvoiceTemplatePreview
                  template={selectedTemplate}
                  config={getPreviewConfig(selectedTemplate)}
                />
              </div>
            </div>

            {/* MODAL FOOTER */}
            <footer className="flex items-center justify-end gap-2.5 border-t border-[var(--app-border)] bg-[var(--app-surface)] px-6 py-4">
              <button
                type="button"
                onClick={() => setSelectedTemplate(null)}
                className="cursor-pointer rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] px-4 py-2 text-sm font-semibold text-[var(--app-text)] transition hover:bg-[var(--app-hover)]"
              >
                {text.close}
              </button>

              <button
                type="button"
                onClick={useTemplate}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[var(--app-effective-accent)] px-5 py-2 text-sm font-semibold text-[var(--app-accent-contrast)] shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:opacity-95 active:translate-y-0"
              >
                {text.useTemplate}
                <span aria-hidden="true">→</span>
              </button>
            </footer>
          </section>
        </div>
      )}

      <UpgradeModal
        open={showUpgradeModal}
        onClose={() => setShowUpgradeModal(false)}
        feature="templates"
        limit={2}
      />
    </div>
  );
}

function LayoutGridIcon() {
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
      <rect x="3" y="3" width="7" height="7" rx="1.5" />
      <rect x="14" y="3" width="7" height="7" rx="1.5" />
      <rect x="3" y="14" width="7" height="7" rx="1.5" />
      <rect x="14" y="14" width="7" height="7" rx="1.5" />
    </svg>
  );
}

function EyeIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-3.5 w-3.5"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7Z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}