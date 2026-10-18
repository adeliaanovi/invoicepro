
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";

import {
  TEMPLATES,
  CATEGORIES,
  DEFAULT_CONFIG,
  InvoiceTemplatePreview,
} from "../../components/invoice/TemplateStep";

export default function Templates() {
  const navigate = useNavigate();

  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");
  const [selectedTemplate, setSelectedTemplate] = useState(null);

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
    return {
      ...DEFAULT_CONFIG,
      template_id: template.id,
      template_name: template.name,
      template_category: template.category,
      template_type: template.type,
      header_color: template.primary,
      accent_color: template.accent,
      text_color: template.primary,
      table_color: template.accent,
    };
  }

  function useTemplate() {
    if (!selectedTemplate) return;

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
    <div className="templates-page w-full min-w-0">
      {/* HEADER */}
      <header className="templates-header">
        <div>
          <span className="templates-eyebrow">
            INVOICE DESIGN
          </span>

          <h1 className="templates-title">Templates</h1>

          <p className="templates-subtitle">
            Pilih desain invoice yang sesuai dengan kebutuhan bisnismu.
          </p>
        </div>

        <div className="templates-total">
          <span className="templates-total-number">
            {filteredTemplates.length}
          </span>
          <span className="templates-total-label">
            Template tersedia
          </span>
        </div>
      </header>

      {/* SEARCH AND FILTER */}
      <section
        className="templates-toolbar"
        aria-label="Cari dan filter template"
      >
        <div className="templates-search-wrap">
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            className="templates-search-icon"
          >
            <circle cx="10.8" cy="10.8" r="6.8" />
            <path d="m16 16 4.2 4.2" />
          </svg>

          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Cari nama atau deskripsi template..."
            aria-label="Cari template"
            className="templates-search"
          />

          {search && (
            <button
              type="button"
              onClick={() => setSearch("")}
              className="templates-clear-search"
              aria-label="Hapus pencarian"
            >
              ×
            </button>
          )}
        </div>

        <div
          className="templates-categories"
          role="group"
          aria-label="Kategori template"
        >
          {CATEGORIES.map((item) => {
            const isActive = category === item;

            return (
              <button
                key={item}
                type="button"
                onClick={() => setCategory(item)}
                aria-pressed={isActive}
                className={`templates-category ${
                  isActive ? "is-active" : ""
                }`}
              >
                {item}
              </button>
            );
          })}
        </div>
      </section>

      {/* RESULTS */}
      <div className="templates-results">
        <p>
          Menampilkan{" "}
          <strong>{filteredTemplates.length}</strong>{" "}
          {filteredTemplates.length === 1 ? "template" : "template"}
          {search.trim() ? (
            <>
              {" "}untuk <strong>“{search.trim()}”</strong>
            </>
          ) : null}
        </p>
      </div>

      {/* TEMPLATE GRID */}
      {filteredTemplates.length > 0 ? (
        <section
          className="templates-grid"
          aria-label="Daftar template invoice"
        >
          {filteredTemplates.map((template, index) => (
            <button
              key={template.id}
              type="button"
              onClick={() => setSelectedTemplate(template)}
              className="templates-card"
              aria-label={`Lihat preview ${template.name}`}
            >
              {/* DOCUMENT PREVIEW */}
              <div className="templates-card-preview">
                <div className="templates-paper-stage">
                  <div className="templates-paper-scale">
                    <InvoiceTemplatePreview
                      template={template}
                      config={getPreviewConfig(template)}
                    />
                  </div>
                </div>

                <span className="templates-number">
                  {String(template.id).padStart(2, "0")}
                </span>

                <span className="templates-preview-hint">
                  Lihat preview
                </span>
              </div>

              {/* TEMPLATE INFORMATION */}
              <div className="templates-card-info">
                <div className="templates-card-heading">
                  <h2 className="templates-card-name">
                    {template.name}
                  </h2>

                  <span className="templates-card-index">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                </div>

                <p className="templates-card-description">
                  {template.description}
                </p>

                <div className="templates-card-footer">
                  <span className="templates-tag">
                    {template.category}
                  </span>

                  <span className="templates-select-label">
                    Pilih template <span aria-hidden="true">→</span>
                  </span>
                </div>
              </div>
            </button>
          ))}
        </section>
      ) : (
        <section className="templates-empty">
          <div className="templates-empty-icon" aria-hidden="true">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
            >
              <circle cx="10.8" cy="10.8" r="6.8" />
              <path d="m16 16 4.2 4.2" />
            </svg>
          </div>

          <h2>Template tidak ditemukan</h2>

          <p>
            Coba kata kunci lain atau pilih kategori yang berbeda.
          </p>

          <button
            type="button"
            onClick={() => {
              setSearch("");
              setCategory("All");
            }}
            className="templates-reset-button"
          >
            Reset pencarian
          </button>
        </section>
      )}

      {/* PREVIEW MODAL */}
      {selectedTemplate && (
        <div
          className="templates-modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setSelectedTemplate(null);
            }
          }}
        >
          <section
            className="templates-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="templates-modal-title"
          >
            {/* MODAL HEADER */}
            <header className="templates-modal-header">
              <div className="templates-modal-heading">
                <span className="templates-eyebrow">
                  TEMPLATE PREVIEW
                </span>

                <h2 id="templates-modal-title">
                  {selectedTemplate.name}
                </h2>

                <p>
                  {selectedTemplate.category}
                  {" · "}
                  {selectedTemplate.description}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setSelectedTemplate(null)}
                className="templates-modal-close"
                aria-label="Tutup preview"
              >
                ×
              </button>
            </header>

            {/* LARGE PREVIEW */}
            <div className="templates-modal-body">
              <div className="templates-modal-paper">
                <InvoiceTemplatePreview
                  template={selectedTemplate}
                  config={getPreviewConfig(selectedTemplate)}
                />
              </div>
            </div>

            {/* MODAL FOOTER */}
            <footer className="templates-modal-footer">
              <button
                type="button"
                onClick={() => setSelectedTemplate(null)}
                className="templates-button-secondary"
              >
                Tutup
              </button>

              <button
                type="button"
                onClick={useTemplate}
                className="templates-button-primary"
              >
                Gunakan Template
                <span aria-hidden="true">→</span>
              </button>
            </footer>
          </section>
        </div>
      )}
    </div>
  );
}
