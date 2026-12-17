import { useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "../../context/AuthContext";
import { useTranslation } from "react-i18next";

import UpgradeModal from "../../components/UpgradeModal";
import ToastNotification from "../../components/ToastNotification";

import {
  getProducts,
  createProduct,
  updateProduct,
  deleteProduct,
} from "../../api/products";

const PRODUCT_IMAGE_BASE = "/images/products";
const PRODUCT_IMAGE_EXT = "jpg";
const LOW_STOCK_LIMIT = 5;

const LOCAL_IMAGES_KEY = "invoicepro-product-images-v1";
const MAX_UPLOAD_MB = 5;
const MAX_UPLOAD_BYTES = MAX_UPLOAD_MB * 1024 * 1024;
const IMAGE_MAX_SIDE = 600;

const emptyForm = {
  name: "",
  description: "",
  price: "",
  stock: "",
  image: "",
  imageChanged: false,
  _imageFile: null,
};

export default function Products() {
  const { t } = useTranslation();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editId, setEditId] = useState(null);
  const [search, setSearch] = useState("");
  const [stockFilter, setStockFilter] = useState("all");
  const [saving, setSaving] = useState(false);
  const [viewMode, setViewMode] = useState("grid");

  const [toast, setToast] = useState({
    open: false,
    type: "success",
    title: "",
    message: "",
    id: 0,
  });

  const showToast = (title, message, type = "success") => {
    setToast((prev) => ({
      open: true,
      type,
      title,
      message,
      id: prev.id + 1,
    }));
  };

  const closeToast = () => {
    setToast((prev) => ({
      ...prev,
      open: false,
    }));
  };

  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  const [showSaveConfirm, setShowSaveConfirm] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleteProductData, setDeleteProductData] = useState(null);
  const [errors, setErrors] = useState({});
  const [form, setForm] = useState({ ...emptyForm });

  const { user } = useAuth();
  const storageKey = `${LOCAL_IMAGES_KEY}-${user?.id ?? "guest"}`;
  const [localImages, setLocalImages] = useState({});

  useEffect(() => {
    setLocalImages(readLocalImages(storageKey));
  }, [storageKey]);

  function saveLocalImage(id, image) {
    setLocalImages((current) => {
      const next = { ...current };
      if (image) {
        next[id] = image;
      } else {
        delete next[id];
      }
      writeLocalImages(storageKey, next);
      return next;
    });
  }

  useEffect(() => {
    loadProducts();
  }, []);

  async function loadProducts(showSkeleton = true) {
    try {
      if (showSkeleton) setLoading(true);
      const data = await getProducts();
      const list = Array.isArray(data) ? data : data?.products ?? [];
      setProducts(list);
      return list;
    } catch (error) {
      console.error("Failed to load products:", error);
      if (showSkeleton) setProducts([]);
      return null;
    } finally {
      if (showSkeleton) setLoading(false);
    }
  }

  function resetForm() {
    setForm({ ...emptyForm });
    setErrors({});
  }

  function openCreate() {
    setEditId(null);
    resetForm();
    setShowSaveConfirm(false);
    setShowDeleteConfirm(false);
    setShowModal(true);
  }

  function openEdit(product) {
    setEditId(product.id);
    setErrors({});
    setShowSaveConfirm(false);
    setShowDeleteConfirm(false);

    setForm({
      name: product.name ?? "",
      description: product.description ?? "",
      price: normalizeDisplayNumber(product.price),
      stock: normalizeDisplayNumber(product.stock ?? 0),
      image:
        product.image_full_url ||
        product.image_url ||
        product.image ||
        product.photo ||
        product.local_image ||
        "",
      imageChanged: false,
      _imageFile: null,
    });

    setShowModal(true);
  }

  function closeModal() {
    if (saving) return;
    setShowModal(false);
    setShowSaveConfirm(false);
    setEditId(null);
    resetForm();
  }

  function handleTextChange(field, value) {
    setForm((current) => ({
      ...current,
      [field]: value,
    }));

    setErrors((current) =>
      current[field] ? { ...current, [field]: undefined } : current
    );
  }

  function cleanDigits(value, maxLength) {
    return value
      .replace(/[^\d]/g, "")
      .replace(/^0+(?=\d)/, "")
      .slice(0, maxLength);
  }

  function handlePriceChange(value) {
    handleTextChange("price", cleanDigits(value, 12));
  }

  function handleStockChange(value) {
    handleTextChange("stock", cleanDigits(value, 9));
  }

  function handleImageChange(dataUrl, fileObj) {
    setForm((current) => ({
      ...current,
      image: dataUrl,
      _imageFile: fileObj || null,
      imageChanged: true,
    }));

    setErrors((current) =>
      current.image ? { ...current, image: undefined } : current
    );
  }

  function handleSubmit(event) {
    event.preventDefault();

    const newErrors = {};
    const cleanName = form.name.trim();
    const cleanPrice = normalizeNumber(form.price);
    const cleanStock = normalizeNumber(form.stock);

    if (!cleanName) {
      newErrors.name = t("productValidationNameRequired");
    }

    if (form.price === "" || cleanPrice < 0) {
      newErrors.price = t("productValidationPrice");
    }

    if (form.stock !== "" && cleanStock < 0) {
      newErrors.stock = t("productValidationStock");
    }

    setErrors(newErrors);
    if (Object.keys(newErrors).length > 0) return;

    // Buka konfirmasi simpan (form modal akan otomatis disembunyikan sementara agar tidak menimpa)
    setShowSaveConfirm(true);
  }

  async function confirmSave() {
    if (saving) return;

    const imageChanged = form.imageChanged;
    const imageValue = form.image;
    const previousIds = new Set(products.map((item) => item.id));

    try {
      setSaving(true);
      const isEditing = Boolean(editId);

      const formData = new FormData();
      formData.append("name", form.name.trim());
      formData.append("description", form.description.trim());
      formData.append("price", normalizeNumber(form.price));
      formData.append("stock", normalizeNumber(form.stock));

      if (imageChanged) {
        if (form._imageFile) {
          formData.append("image", form._imageFile);
        } else if (!imageValue) {
          formData.append("remove_image", "1");
        }
      }

      if (isEditing) {
        await updateProduct(editId, formData);
      } else {
        await createProduct(formData);
      }

      setShowSaveConfirm(false);
      setShowModal(false);
      setEditId(null);
      resetForm();

      const freshList = await loadProducts(false);

      if (imageChanged) {
        const targetId = isEditing
          ? editId
          : freshList?.find((item) => !previousIds.has(item.id))?.id;

        if (targetId !== undefined && targetId !== null) {
          saveLocalImage(targetId, imageValue || null);
        }
      }

      showToast(
        isEditing ? t("productUpdatedTitle") : t("productAddedTitle"),
        isEditing ? t("productUpdatedMessage") : t("productAddedMessage")
      );
    } catch (error) {
      console.error("Failed to save product:", error?.response?.data || error);
      const backendMessage = error?.response?.data?.message;

      if (backendMessage?.toLowerCase().includes("plan limit")) {
        setShowSaveConfirm(false);
        setShowModal(false);
        setShowUpgradeModal(true);
        return;
      }

      const validationErrors = error?.response?.data?.errors;
      if (validationErrors && typeof validationErrors === "object") {
        const formattedErrors = {};
        Object.entries(validationErrors).forEach(([field, messages]) => {
          formattedErrors[field] = Array.isArray(messages)
            ? messages[0]
            : String(messages);
        });

        setShowSaveConfirm(false);
        setErrors(formattedErrors);
        return;
      }

      setShowSaveConfirm(false);
      showToast(
        t("productSaveErrorTitle"),
        backendMessage || t("productSaveErrorMessage"),
        "error"
      );
    } finally {
      setSaving(false);
    }
  }

  function handleDelete(id) {
    const product = products.find((item) => item.id === id);
    if (!product) return;

    setShowModal(false);
    setShowSaveConfirm(false);
    setDeleteProductData(product);
    setShowDeleteConfirm(true);
  }

  async function confirmDelete() {
    if (saving || !deleteProductData) return;

    try {
      setSaving(true);
      await deleteProduct(deleteProductData.id);
      saveLocalImage(deleteProductData.id, "");

      setShowDeleteConfirm(false);
      setDeleteProductData(null);

      await loadProducts(false);

      showToast(t("productDeletedTitle"), t("productDeletedMessage"));
    } catch (error) {
      console.error(
        "Failed to delete product:",
        error?.response?.data || error
      );
      setShowDeleteConfirm(false);
      showToast(
        t("productDeleteErrorTitle"),
        error?.response?.data?.message || t("productDeleteErrorMessage"),
        "error"
      );
    } finally {
      setSaving(false);
    }
  }

  const displayProducts = useMemo(
    () =>
      products.map((product) => ({
        ...product,
        local_image: localImages[product.id],
      })),
    [products, localImages]
  );

  const outCount = useMemo(
    () =>
      products.filter((product) => normalizeNumber(product.stock) === 0).length,
    [products]
  );

  const lowCount = useMemo(
    () =>
      products.filter((product) => {
        const stock = normalizeNumber(product.stock);
        return stock !== 0 && stock <= LOW_STOCK_LIMIT;
      }).length,
    [products]
  );

  const okCount = products.length - outCount - lowCount;

  const filteredProducts = useMemo(() => {
    const keyword = search.trim().toLowerCase();

    return displayProducts.filter((product) => {
      const stock = normalizeNumber(product.stock);

      if (stockFilter === "out" && stock !== 0) return false;
      if (stockFilter === "low" && (stock === 0 || stock > LOW_STOCK_LIMIT))
        return false;
      if (stockFilter === "ok" && stock <= LOW_STOCK_LIMIT) return false;

      if (!keyword) return true;

      const name = product.name ?? "";
      const description = product.description ?? "";
      return (
        name.toLowerCase().includes(keyword) ||
        description.toLowerCase().includes(keyword)
      );
    });
  }, [displayProducts, search, stockFilter]);

  const totalStock = products.reduce(
    (total, product) => total + normalizeNumber(product.stock),
    0
  );

  const totalValue = products.reduce(
    (total, product) =>
      total + normalizeNumber(product.price) * normalizeNumber(product.stock),
    0
  );

  function formatRupiah(value) {
    const number = normalizeNumber(value);
    return "Rp " + number.toLocaleString("id-ID");
  }

  if (loading) {
    return <ProductsLoading />;
  }

  const isTable = viewMode === "table";
  const hasActiveFilter = Boolean(search.trim()) || stockFilter !== "all";

  return (
    <div className="products-page">
      <UpgradeModal
        open={showUpgradeModal}
        onClose={() => setShowUpgradeModal(false)}
        feature="products"
        limit={10}
      />

      {/* =================================================
          HERO SPLIT (SELARAS DENGAN DASHBOARD & CUSTOMERS)
      ================================================= */}
      <section className="products-hero-split">
        <div className="products-banner">
          <div className="products-banner-content">
            <span className="products-banner-label">CATALOG & INVENTORY</span>
            <h2>{t("products")}</h2>
            <p>{t("productPageDescription")}</p>

            <div className="products-banner-actions">
              <button
                type="button"
                onClick={openCreate}
                className="products-primary-btn"
              >
                <PlusIcon size={16} />
                <span>{t("productAdd")}</span>
              </button>
            </div>
          </div>

          <div className="products-banner-art" aria-hidden="true">
            <span className="products-art-orbit products-art-orbit-one" />
            <span className="products-art-orbit products-art-orbit-two" />
            <span className="products-art-sparkle sparkle-one">✦</span>
            <span className="products-art-sparkle sparkle-two">✦</span>

            <div className="products-art-chip">
              <span className="products-art-chip-icon">
                <TagIcon />
              </span>
              <div className="products-art-chip-lines">
                <i />
                <i />
              </div>
            </div>

            <div className="products-art-card">
              <div className="products-art-card-top">
                <span className="products-art-card-icon">
                  <ProductIcon size={15} />
                </span>
                <span className="products-art-status-dot" />
              </div>

              <div className="products-art-item-row">
                <span className="products-art-item-thumb" />
                <div className="products-art-item-text">
                  <i />
                  <i />
                </div>
              </div>

              <div className="products-art-divider" />

              <div className="products-art-lines">
                <span />
                <span />
              </div>
            </div>
          </div>
        </div>

        <div className="products-stats-stack">
          <div className="products-stat-card tone-navy">
            <div className="products-stat-icon">
              <ValueIcon />
            </div>
            <div className="products-stat-copy">
              <span className="products-stat-label">
                {t("productInventoryValue")}
              </span>
              <strong title={formatRupiah(totalValue)}>
                {formatRupiah(totalValue)}
              </strong>
            </div>
          </div>

          <div className="products-stat-card tone-blue">
            <div className="products-stat-icon">
              <ProductIcon size={18} />
            </div>
            <div className="products-stat-copy">
              <span className="products-stat-label">
                {t("productTotalProducts")}
              </span>
              <strong>{products.length}</strong>
            </div>
          </div>

          <div className="products-stat-card tone-slate">
            <div className="products-stat-icon">
              <StockIcon />
            </div>
            <div className="products-stat-copy">
              <span className="products-stat-label">
                {t("productTotalStock")}
              </span>
              <strong>{totalStock.toLocaleString("id-ID")}</strong>
            </div>
          </div>
        </div>
      </section>

      {/* =================================================
          UNIFIED PRODUCT CATALOG PANEL
      ================================================= */}
      <section className="products-panel">
        <div className="products-panel-header">
          <div className="products-panel-heading">
            <div className="products-panel-title-row">
              <h2>{t("products")}</h2>
              <span className="products-count-badge">
                {filteredProducts.length}
              </span>
            </div>
            <p>{t("productBasedOnStock")}</p>
          </div>

          <div className="products-toolbar-controls">
            <div className="products-search-wrap">
              <span className="products-search-icon">
                <SearchIcon />
              </span>

              <input
                type="text"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder={t("productSearchPlaceholder")}
                className="products-search-input"
              />

              {search && (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  aria-label="Clear search"
                  className="products-search-clear"
                >
                  <CloseIcon size={13} />
                </button>
              )}
            </div>

            <div className="products-view-toggle">
              <button
                type="button"
                onClick={() => setViewMode("grid")}
                aria-label={t("productGridView")}
                aria-pressed={!isTable}
                className={`products-view-btn ${!isTable ? "is-active" : ""}`}
              >
                <GridIcon />
              </button>

              <button
                type="button"
                onClick={() => setViewMode("table")}
                aria-label={t("productTableView")}
                aria-pressed={isTable}
                className={`products-view-btn ${isTable ? "is-active" : ""}`}
              >
                <ListIcon />
              </button>
            </div>
          </div>
        </div>

        <div className="products-filter-bar">
          <button
            type="button"
            onClick={() => setStockFilter("all")}
            className={`products-filter-pill ${
              stockFilter === "all" ? "is-active" : ""
            }`}
          >
            <span>All</span>
            <span className="pill-count">{products.length}</span>
          </button>

          <button
            type="button"
            onClick={() => setStockFilter("ok")}
            className={`products-filter-pill ${
              stockFilter === "ok" ? "is-active" : ""
            }`}
          >
            <i className="pill-dot dot-ok" />
            <span>{t("productInStock")}</span>
            <span className="pill-count">{okCount}</span>
          </button>

          <button
            type="button"
            onClick={() => setStockFilter("low")}
            className={`products-filter-pill ${
              stockFilter === "low" ? "is-active" : ""
            }`}
          >
            <i className="pill-dot dot-low" />
            <span>{t("productLow")}</span>
            <span className="pill-count">{lowCount}</span>
          </button>

          <button
            type="button"
            onClick={() => setStockFilter("out")}
            className={`products-filter-pill ${
              stockFilter === "out" ? "is-active" : ""
            }`}
          >
            <i className="pill-dot dot-out" />
            <span>{t("productOut")}</span>
            <span className="pill-count">{outCount}</span>
          </button>
        </div>

        {filteredProducts.length === 0 ? (
          <EmptyState
            t={t}
            hasFilter={hasActiveFilter}
            onCreate={openCreate}
            onClear={() => {
              setSearch("");
              setStockFilter("all");
            }}
          />
        ) : (
          <>
            <div
              className={`products-grid-wrap ${
                isTable ? "products-mobile-only" : ""
              }`}
            >
              {filteredProducts.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  formatRupiah={formatRupiah}
                  onEdit={openEdit}
                  onDelete={handleDelete}
                  t={t}
                />
              ))}
            </div>

            {isTable && (
              <div className="products-desktop-table">
                <div className="products-table-head">
                  <span>{t("productName")}</span>
                  <span>{t("productDescription")}</span>
                  <span>{t("productPrice")}</span>
                  <span>{t("productStock")}</span>
                  <span className="text-right">{t("productActions")}</span>
                </div>

                <div className="products-table-body">
                  {filteredProducts.map((product) => (
                    <ProductRow
                      key={product.id}
                      product={product}
                      formatRupiah={formatRupiah}
                      onEdit={openEdit}
                      onDelete={handleDelete}
                      t={t}
                    />
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </section>

      {/* =================================================
          1. ADD / EDIT PRODUCT MODAL
          (Hanya tampil saat showSaveConfirm false agar tidak menimpa)
      ================================================= */}
      {showModal && !showSaveConfirm && (
        <ProductModal
          editId={editId}
          form={form}
          errors={errors}
          saving={saving}
          onClose={closeModal}
          onSubmit={handleSubmit}
          onPriceChange={handlePriceChange}
          onStockChange={handleStockChange}
          onTextChange={handleTextChange}
          onImageChange={handleImageChange}
          t={t}
        />
      )}

      {/* =================================================
          2. SAVE CONFIRMATION MODAL (SINGLE POP-UP, NO OVERLAP)
      ================================================= */}
      {showSaveConfirm && (
        <SaveConfirmDialog
          editId={editId}
          productName={form.name}
          saving={saving}
          onConfirm={confirmSave}
          onCancel={() => {
            if (!saving) setShowSaveConfirm(false);
          }}
          t={t}
        />
      )}

      {/* =================================================
          3. DELETE CONFIRMATION MODAL (SINGLE POP-UP, NO OVERLAP)
      ================================================= */}
      {showDeleteConfirm && (
        <DeleteConfirmDialog
          product={deleteProductData}
          saving={saving}
          onConfirm={confirmDelete}
          onCancel={() => {
            if (!saving) {
              setShowDeleteConfirm(false);
              setDeleteProductData(null);
            }
          }}
          t={t}
        />
      )}

      {/* TOAST NOTIFICATION */}
      <ToastNotification
        key={toast.id}
        open={toast.open}
        type={toast.type}
        title={toast.title}
        message={toast.message}
        onClose={closeToast}
      />
    </div>
  );
}

/* =========================================================
   SAVE & DELETE CONFIRMATION DIALOGS (SELF-CONTAINED)
========================================================= */

function SaveConfirmDialog({
  editId,
  productName,
  saving,
  onConfirm,
  onCancel,
  t,
}) {
  useEffect(() => {
    function handleKeyDown(event) {
      if (event.key === "Escape" && !saving) onCancel();
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [saving, onCancel]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="products-modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget && !saving) onCancel();
      }}
    >
      <div className="products-confirm-box">
        <div className="products-confirm-icon-wrap is-save">
          <span className="products-confirm-ring-outer" />
          <span className="products-confirm-ring-inner" />
          <span className="products-confirm-icon">
            <CheckCircleIcon />
          </span>
        </div>

        <h2>
          {editId
            ? t("productConfirmSaveChangesTitle")
            : t("productConfirmAddTitle")}
        </h2>

        <p className="products-confirm-desc">
          {editId
            ? t("productConfirmSaveChangesMessage", {
                name: productName || t("productThisProduct"),
              })
            : t("productConfirmAddMessage", {
                name: productName || t("productThisProduct"),
              })}
        </p>

        <div className="products-confirm-actions">
          <button
            type="button"
            onClick={onCancel}
            disabled={saving}
            className="products-btn-edit"
          >
            {t("cancel")}
          </button>

          <button
            type="button"
            onClick={onConfirm}
            disabled={saving}
            className="products-primary-btn"
          >
            {saving ? t("saving") : t("yes")}
          </button>
        </div>
      </div>
    </div>
  );
}

function DeleteConfirmDialog({ product, saving, onConfirm, onCancel, t }) {
  useEffect(() => {
    function handleKeyDown(event) {
      if (event.key === "Escape" && !saving) onCancel();
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [saving, onCancel]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="products-modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget && !saving) onCancel();
      }}
    >
      <div className="products-confirm-box">
        <div className="products-confirm-icon-wrap is-delete">
          <span className="products-confirm-ring-outer" />
          <span className="products-confirm-ring-inner" />
          <span className="products-confirm-icon">
            <DeleteIcon size={22} />
          </span>
        </div>

        <h2>{t("productConfirmDeleteTitle")}</h2>

        <p className="products-confirm-desc">
          {t("productConfirmDeleteMessage")}{" "}
          <strong>{product?.name || t("productThisProduct")}</strong>?
        </p>

        <p className="products-confirm-warning">{t("productDeleteWarning")}</p>

        <div className="products-confirm-actions">
          <button
            type="button"
            onClick={onCancel}
            disabled={saving}
            className="products-btn-edit"
          >
            {t("cancel")}
          </button>

          <button
            type="button"
            onClick={onConfirm}
            disabled={saving}
            className="products-btn-danger-solid"
          >
            {saving ? t("deleting") : t("yes")}
          </button>
        </div>
      </div>
    </div>
  );
}

/* =========================================================
   STOCK STATUS HELPER
========================================================= */

function getStockStatus(stock, t) {
  if (stock === 0) {
    return {
      label: t("productOutOfStock"),
      tone: "status-out",
      meterPct: 0,
    };
  }

  if (stock <= LOW_STOCK_LIMIT) {
    return {
      label: t("productLowStock"),
      tone: "status-low",
      meterPct: Math.max(18, Math.round((stock / 20) * 100)),
    };
  }

  return {
    label: t("productInStock"),
    tone: "status-ok",
    meterPct: Math.min(100, Math.max(45, Math.round((stock / 25) * 100))),
  };
}

/* =========================================================
   PRODUCT CARD (MODERN EDITORIAL STYLE)
========================================================= */

function ProductCard({ product, formatRupiah, onEdit, onDelete, t }) {
  const stock = normalizeNumber(product.stock);
  const status = getStockStatus(stock, t);
  const unitValue = normalizeNumber(product.price) * stock;

  return (
    <article className="products-catalog-card">
      <div className="products-card-top">
        <ProductImage
          product={product}
          sizeClass="products-card-thumb"
          textClass="products-initial-md"
        />

        <div className="products-card-title-block">
          <span className={`products-stock-badge ${status.tone}`}>
            <i className="products-badge-dot" />
            {status.label}
          </span>
          <h3 title={product.name}>{product.name || t("productUnnamed")}</h3>
        </div>
      </div>

      <p className="products-card-desc">
        {product.description || t("productNoDescription")}
      </p>

      <div className="products-card-metrics">
        <div className="products-metric-block">
          <span className="products-metric-label">{t("productPrice")}</span>
          <strong className="products-metric-price">
            {formatRupiah(product.price)}
          </strong>
        </div>

        <div className="products-metric-block is-right">
          <span className="products-metric-label">{t("productStock")}</span>
          <strong className="products-metric-stock">
            {stock.toLocaleString("id-ID")} <small>{t("productUnits")}</small>
          </strong>
        </div>
      </div>

      <div className="products-card-meter">
        <div className="products-meter-track">
          <span
            className={`products-meter-fill ${status.tone}`}
            style={{ width: `${status.meterPct}%` }}
          />
        </div>
        <span className="products-meter-sub">{formatRupiah(unitValue)}</span>
      </div>

      <div className="products-card-footer">
        <button
          type="button"
          onClick={() => onEdit(product)}
          className="products-btn-edit"
        >
          <EditIcon />
          <span>{t("productEdit")}</span>
        </button>

        <button
          type="button"
          onClick={() => onDelete(product.id)}
          aria-label={t("productDelete")}
          title={t("productDelete")}
          className="products-btn-delete-icon"
        >
          <DeleteIcon />
        </button>
      </div>
    </article>
  );
}

/* =========================================================
   PRODUCT ROW (TABLE)
========================================================= */

function ProductRow({ product, formatRupiah, onEdit, onDelete, t }) {
  const stock = normalizeNumber(product.stock);
  const status = getStockStatus(stock, t);

  return (
    <div className="products-table-row">
      <div className="products-cell-main">
        <ProductImage
          product={product}
          sizeClass="products-row-thumb"
          textClass="products-initial-sm"
        />
        <strong title={product.name}>
          {product.name || t("productUnnamed")}
        </strong>
      </div>

      <p className="products-cell-desc">
        {product.description || t("productNoDescription")}
      </p>

      <strong className="products-cell-price">
        {formatRupiah(product.price)}
      </strong>

      <div className="products-cell-stock">
        <span className="products-stock-num">
          {stock.toLocaleString("id-ID")}
        </span>
        <span className={`products-stock-badge ${status.tone}`}>
          <i className="products-badge-dot" />
          {status.label}
        </span>
      </div>

      <div className="products-cell-actions">
        <button
          type="button"
          onClick={() => onEdit(product)}
          className="products-btn-edit"
        >
          <EditIcon />
          <span>{t("productEdit")}</span>
        </button>

        <button
          type="button"
          onClick={() => onDelete(product.id)}
          className="products-btn-delete"
        >
          <DeleteIcon />
          <span>{t("productDelete")}</span>
        </button>
      </div>
    </div>
  );
}

/* =========================================================
   PRODUCT IMAGE
========================================================= */

function ProductImage({
  product,
  sizeClass = "products-row-thumb",
  textClass = "products-initial-sm",
}) {
  const { name, image_full_url, image_url, image, photo, local_image } =
    product || {};

  const sources = useMemo(
    () =>
      getImageSources({
        name,
        image_full_url,
        image_url,
        image,
        photo,
        local_image,
      }),
    [name, image_full_url, image_url, image, photo, local_image]
  );

  const [index, setIndex] = useState(0);

  useEffect(() => {
    setIndex(0);
  }, [sources]);

  const src = sources[index];

  if (!src) {
    const initial = name?.trim()?.charAt(0)?.toUpperCase() || "P";

    return (
      <div className={`products-avatar ${sizeClass} ${textClass}`}>
        {initial}
      </div>
    );
  }

  return (
    <div className={`products-img-box ${sizeClass}`}>
      <img
        key={src}
        src={src}
        alt={name || "Product"}
        loading="lazy"
        decoding="async"
        onError={() => setIndex((current) => current + 1)}
      />
    </div>
  );
}

function getImageSources(product) {
  const list = [];

  if (
    typeof product.image_full_url === "string" &&
    product.image_full_url.trim()
  ) {
    list.push(product.image_full_url.trim());
  }

  if (typeof product.local_image === "string" && product.local_image) {
    list.push(product.local_image);
  }

  const own = product.image_url || product.image || product.photo;
  if (
    typeof own === "string" &&
    own.trim() &&
    !own.startsWith("product-images/")
  ) {
    list.push(own.trim());
  }

  const slug = slugify(product.name);
  if (slug) {
    list.push(`${PRODUCT_IMAGE_BASE}/${slug}.${PRODUCT_IMAGE_EXT}`);
  }

  list.push(`${PRODUCT_IMAGE_BASE}/default.${PRODUCT_IMAGE_EXT}`);
  return list;
}

function slugify(value) {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/* =========================================================
   EMPTY STATE
========================================================= */

function EmptyState({ hasFilter, onCreate, onClear, t }) {
  return (
    <div className="products-empty-state">
      <div className="products-empty-icon">
        {hasFilter ? <SearchIcon /> : <ProductIcon size={22} />}
      </div>

      <h3>{hasFilter ? t("productNoResults") : t("productEmptyTitle")}</h3>

      <p>
        {hasFilter
          ? t("productTryDifferentSearch")
          : t("productEmptyDescription")}
      </p>

      {hasFilter ? (
        <button
          type="button"
          onClick={onClear}
          className="products-btn-edit"
        >
          {t("productClearSearch")}
        </button>
      ) : (
        <button
          type="button"
          onClick={onCreate}
          className="products-primary-btn"
        >
          <PlusIcon size={15} />
          <span>{t("productAdd")}</span>
        </button>
      )}
    </div>
  );
}

/* =========================================================
   PRODUCT MODAL
========================================================= */

function ProductModal({
  editId,
  form,
  errors,
  saving,
  onClose,
  onSubmit,
  onPriceChange,
  onStockChange,
  onTextChange,
  onImageChange,
  t,
}) {
  useEffect(() => {
    function handleKeyDown(event) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="products-modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form onSubmit={onSubmit} noValidate className="products-modal-box">
        <div className="products-modal-header">
          <div className="products-modal-title-group">
            <span className="products-modal-icon">
              <ProductIcon size={19} />
            </span>
            <div>
              <h2>{editId ? t("productEditTitle") : t("productAddTitle")}</h2>
              <p>
                {editId
                  ? t("productEditDescription")
                  : t("productAddDescription")}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="products-modal-close"
          >
            <CloseIcon size={16} />
          </button>
        </div>

        <div className="products-modal-body">
          <div className="products-modal-grid">
            <ImageUpload
              name={form.name}
              value={form.image}
              error={errors?.image}
              onChange={onImageChange}
              t={t}
            />

            <div className="products-modal-fields">
              <div className="products-field">
                <label>
                  {t("productName")}
                  <span className="products-required">*</span>
                </label>
                <input
                  type="text"
                  value={form.name}
                  onChange={(event) => onTextChange("name", event.target.value)}
                  placeholder={t("productNamePlaceholder")}
                  maxLength={255}
                  className={`products-input ${
                    errors?.name ? "is-invalid" : ""
                  }`}
                />
                {errors?.name && (
                  <p className="products-field-error">{errors.name}</p>
                )}
              </div>

              <div className="products-field">
                <label>{t("productDescription")}</label>
                <textarea
                  value={form.description}
                  onChange={(event) =>
                    onTextChange("description", event.target.value)
                  }
                  placeholder={t("productDescriptionPlaceholder")}
                  rows={3}
                  className="products-input products-textarea"
                />
                {errors?.description && (
                  <p className="products-field-error">{errors.description}</p>
                )}
              </div>

              <div className="products-form-row">
                <div className="products-field">
                  <label>
                    {t("productPrice")}
                    <span className="products-required">*</span>
                  </label>
                  <div
                    className={`products-input-group ${
                      errors?.price ? "is-invalid" : ""
                    }`}
                  >
                    <span className="products-input-addon">Rp</span>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={formatThousands(form.price)}
                      onChange={(event) => onPriceChange(event.target.value)}
                      placeholder="0"
                    />
                  </div>
                  <span className="products-field-help">
                    {t("productPriceHelp")}
                  </span>
                  {errors?.price && (
                    <p className="products-field-error">{errors.price}</p>
                  )}
                </div>

                <div className="products-field">
                  <label>{t("productStock")}</label>
                  <div
                    className={`products-input-group ${
                      errors?.stock ? "is-invalid" : ""
                    }`}
                  >
                    <input
                      type="text"
                      inputMode="numeric"
                      value={formatThousands(form.stock)}
                      onChange={(event) => onStockChange(event.target.value)}
                      placeholder="0"
                    />
                    <span className="products-input-addon is-right">
                      {t("productUnits")}
                    </span>
                  </div>
                  <span className="products-field-help">
                    {t("productStockHelp")}
                  </span>
                  {errors?.stock && (
                    <p className="products-field-error">{errors.stock}</p>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="products-modal-footer">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="products-btn-edit"
          >
            {t("cancel")}
          </button>

          <button
            type="submit"
            disabled={saving}
            className="products-primary-btn"
          >
            {saving
              ? t("saving")
              : editId
                ? t("saveChanges")
                : t("productAdd")}
          </button>
        </div>
      </form>
    </div>
  );
}

/* =========================================================
   IMAGE UPLOAD
========================================================= */

function ImageUpload({ name, value, error, onChange, t }) {
  const inputRef = useRef(null);
  const [processing, setProcessing] = useState(false);
  const [localError, setLocalError] = useState("");

  async function handleFile(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    setLocalError("");

    if (!file.type?.startsWith("image/")) {
      setLocalError(t("productImageTypeError"));
      return;
    }

    if (file.size > MAX_UPLOAD_BYTES) {
      setLocalError(t("productImageSizeError", { size: MAX_UPLOAD_MB }));
      return;
    }

    try {
      setProcessing(true);
      const dataUrl = await compressImage(file);
      onChange(dataUrl, file);
    } catch {
      setLocalError(t("productImageReadError"));
    } finally {
      setProcessing(false);
    }
  }

  const shownError = localError || error;
  const hasImage = Boolean(value);

  return (
    <div className="products-upload-col">
      <label className="products-upload-label">{t("productImage")}</label>

      <div className="products-upload-frame">
        <ProductImage
          product={{ name, image_url: value }}
          sizeClass="products-upload-preview"
          textClass="products-initial-lg"
        />
      </div>

      <div className="products-upload-actions">
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={processing}
          className="products-btn-edit"
        >
          <UploadIcon />
          <span>
            {processing
              ? t("processing")
              : hasImage
                ? t("productChangeImage")
                : t("productUploadImage")}
          </span>
        </button>

        {hasImage && (
          <button
            type="button"
            onClick={() => {
              setLocalError("");
              onChange("");
            }}
            className="products-btn-delete"
          >
            {t("remove")}
          </button>
        )}
      </div>

      <p className="products-upload-help">
        {t("productImageHelp", { size: MAX_UPLOAD_MB })}
      </p>

      {shownError && <p className="products-field-error">{shownError}</p>}

      <input
        ref={inputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="products-hidden-input"
        onChange={handleFile}
      />
    </div>
  );
}

function compressImage(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("read-failed"));

    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("decode-failed"));

      img.onload = () => {
        const scale = Math.min(
          1,
          IMAGE_MAX_SIDE / Math.max(img.width, img.height)
        );
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));

        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;

        const ctx = canvas.getContext("2d");
        ctx.fillStyle = "#FFFFFF";
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        resolve(canvas.toDataURL("image/jpeg", 0.82));
      };

      img.src = reader.result;
    };

    reader.readAsDataURL(file);
  });
}

function readLocalImages(key) {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(key);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function writeLocalImages(key, images) {
  if (typeof window === "undefined") return false;
  try {
    window.localStorage.setItem(key, JSON.stringify(images));
    return true;
  } catch {
    return false;
  }
}

/* =========================================================
   LOADING SKELETON
========================================================= */

function ProductsLoading() {
  return (
    <div className="products-page">
      <div className="products-hero-split">
        <div className="products-skeleton products-sk-banner" />
        <div className="products-stats-stack">
          <div className="products-skeleton products-sk-stat" />
          <div className="products-skeleton products-sk-stat" />
          <div className="products-skeleton products-sk-stat" />
        </div>
      </div>

      <div className="products-skeleton products-sk-panel" />
    </div>
  );
}

/* =========================================================
   DATA HELPERS
========================================================= */

function normalizeDisplayNumber(value) {
  if (value === null || value === undefined || value === "") return "";
  const number = Number(value);
  if (Number.isNaN(number)) return "";
  return String(Math.max(0, number));
}

function normalizeNumber(value) {
  if (value === null || value === undefined || value === "") return 0;
  if (typeof value === "number") return Number.isFinite(value) ? value : 0;
  const cleaned = String(value).replace(/[^\d.-]/g, "");
  const number = Number(cleaned);
  return Number.isFinite(number) ? number : 0;
}

function formatThousands(value) {
  if (value === "" || value === null || value === undefined) return "";
  const number = Number(value);
  return Number.isFinite(number) ? number.toLocaleString("id-ID") : "";
}

/* =========================================================
   ICONS
========================================================= */

function PlusIcon({ size = 16 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24">
      <path d="M12 5v14" />
      <path d="M5 12h14" />
    </svg>
  );
}

function ProductIcon({ size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24">
      <path d="M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3z" />
      <path d="M4 7.5L12 12l8-4.5" />
      <path d="M12 12v9" />
    </svg>
  );
}

function StockIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24">
      <path d="M4 7h16" />
      <path d="M4 12h16" />
      <path d="M4 17h16" />
      <path d="M7 4v16" />
      <path d="M17 4v16" />
    </svg>
  );
}

function ValueIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24">
      <circle cx="12" cy="12" r="8" />
      <path d="M12 8v8" />
      <path d="M15 10c0-1.1-1.3-2-3-2s-3 .9-3 2 1.3 2 3 2 3 .9 3 2-1.3 2-3 2-3-.9-3-2" />
    </svg>
  );
}

function TagIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24">
      <path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z" />
      <line x1="7" y1="7" x2="7.01" y2="7" />
    </svg>
  );
}

function SearchIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24">
      <circle cx="11" cy="11" r="6.5" />
      <path d="M16 16l4 4" />
    </svg>
  );
}

function GridIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24">
      <rect x="4" y="4" width="6.5" height="6.5" rx="1.5" />
      <rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5" />
      <rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5" />
      <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5" />
    </svg>
  );
}

function ListIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24">
      <path d="M4 6h16" />
      <path d="M4 12h16" />
      <path d="M4 18h16" />
    </svg>
  );
}

function EditIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24">
      <path d="M12 20h9" />
      <path d="M16.5 3.5a2.1 2.1 0 013 3L8 18l-4 1 1-4z" />
    </svg>
  );
}

function DeleteIcon({ size = 13 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24">
      <path d="M3 6h18" />
      <path d="M8 6V4h8v2" />
      <path d="M19 6l-1 15H6L5 6" />
      <path d="M10 11v6" />
      <path d="M14 11v6" />
    </svg>
  );
}

function CheckCircleIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24">
      <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
      <polyline points="22 4 12 14.01 9 11.01" />
    </svg>
  );
}

function UploadIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24">
      <path d="M12 16V4" />
      <path d="M7 9l5-5 5 5" />
      <path d="M4 16v3a1 1 0 001 1h14a1 1 0 001-1v-3" />
    </svg>
  );
}

function CloseIcon({ size = 16 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24">
      <path d="M6 6l12 12" />
      <path d="M18 6L6 18" />
    </svg>
  );
}