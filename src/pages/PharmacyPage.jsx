import { useEffect, useMemo, useState } from "react";
import { getAllergyClasses } from "../api/allergiesApi";
import {
  adjustMedicineStock,
  createMedicine,
  deleteMedicine,
  getExpiringSoonMedicines,
  getLowStockMedicines,
  getMedicines,
  updateMedicine,
} from "../api/pharmacyApi";
import SearchableSelect from "../components/SearchableSelect";
import { Alert, Badge, Button, Card, DataTable, FormField } from "../components/ui";
import { useToast } from "../components/ToastProvider";
import { useAuth } from "../context/AuthContext";

const INITIAL_MEDICINE_FORM = {
  name: "",
  strength: "",
  form: "Tablet",
  allergyClassId: "",
  stockQty: "50",
  reorderLevel: "10",
  unitPrice: "25",
  expiryDate: "",
  batchNo: "",
};

export default function PharmacyPage() {
  const { role } = useAuth();
  const { showToast } = useToast();
  const isAdmin = String(role || "").toUpperCase() === "ADMIN";

  const [medicines, setMedicines] = useState([]);
  const [allergyClasses, setAllergyClasses] = useState([]);
  const [filterMode, setFilterMode] = useState("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [loading, setLoading] = useState(true);

  const [form, setForm] = useState(INITIAL_MEDICINE_FORM);
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);

  const [stockMedId, setStockMedId] = useState("");
  const [stockDelta, setStockDelta] = useState("");
  const [stockReason, setStockReason] = useState("");
  const [adjustingStock, setAdjustingStock] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function refreshMedicines(mode = filterMode, query = searchTerm) {
    setLoading(true);
    setError("");
    try {
      let list = [];
      if (mode === "low") {
        list = await getLowStockMedicines();
      } else if (mode === "expiring") {
        list = await getExpiringSoonMedicines(60);
      } else {
        list = await getMedicines(query);
      }
      setMedicines(Array.isArray(list) ? list : []);
    } catch (err) {
      setError(err.message || "Failed to load medicines");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;
    Promise.all([getMedicines(), getAllergyClasses().catch(() => [])])
      .then(([medList, classes]) => {
        if (!active) return;
        setMedicines(Array.isArray(medList) ? medList : []);
        setAllergyClasses(Array.isArray(classes) ? classes : []);
      })
      .catch((err) => {
        if (active) setError(err.message || "Failed to load pharmacy inventory");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const medicineOptions = useMemo(
    () =>
      medicines.map((m) => ({
        value: String(m.id),
        label: `${m.name} ${m.strength || ""} (${m.form || ""}) — Qty: ${m.stockQty ?? 0}`,
      })),
    [medicines]
  );

  async function handleSaveMedicine(e) {
    e.preventDefault();
    setError("");
    setSuccess("");
    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        strength: form.strength.trim(),
        form: form.form.trim(),
        allergyClassId: form.allergyClassId ? Number(form.allergyClassId) : null,
        stockQty: Number(form.stockQty || 0),
        reorderLevel: Number(form.reorderLevel || 0),
        unitPrice: Number(form.unitPrice || 0),
        expiryDate: form.expiryDate || null,
        batchNo: form.batchNo.trim() || null,
      };
      if (editingId) {
        await updateMedicine(editingId, payload);
        showToast({ variant: "success", title: "Medicine updated", message: payload.name });
        setSuccess(`Updated ${payload.name}.`);
      } else {
        await createMedicine(payload);
        showToast({ variant: "success", title: "Medicine added", message: payload.name });
        setSuccess(`Added ${payload.name}.`);
      }
      setEditingId(null);
      setForm(INITIAL_MEDICINE_FORM);
      await refreshMedicines();
    } catch (err) {
      const msg = err.message || "Failed to save medicine";
      setError(msg);
      showToast({ variant: "error", title: "Save failed", message: msg });
    } finally {
      setSaving(false);
    }
  }

  function startEditMedicine(med) {
    setEditingId(med.id);
    setForm({
      name: med.name || "",
      strength: med.strength || "",
      form: med.form || "Tablet",
      allergyClassId: med.allergyClassId ? String(med.allergyClassId) : "",
      stockQty: String(med.stockQty ?? 0),
      reorderLevel: String(med.reorderLevel ?? 0),
      unitPrice: String(med.unitPrice ?? 0),
      expiryDate: med.expiryDate || "",
      batchNo: med.batchNo || "",
    });
  }

  async function handleDeleteMedicine(med) {
    setError("");
    setSuccess("");
    try {
      await deleteMedicine(med.id);
      showToast({ variant: "success", title: "Medicine deleted", message: med.name });
      await refreshMedicines();
    } catch (err) {
      const msg = err.message || "Failed to delete medicine";
      setError(msg);
      showToast({ variant: "error", title: "Delete failed", message: msg });
    }
  }

  async function handleAdjustStock(e) {
    e.preventDefault();
    if (!stockMedId || stockDelta === "" || !stockReason.trim()) return;
    setError("");
    setSuccess("");
    setAdjustingStock(true);
    try {
      await adjustMedicineStock(stockMedId, {
        changeQty: Number(stockDelta),
        reason: stockReason.trim(),
      });
      setStockDelta("");
      setStockReason("");
      showToast({ variant: "success", title: "Stock adjusted", message: "Inventory updated." });
      setSuccess("Stock adjustment saved.");
      await refreshMedicines();
    } catch (err) {
      const msg = err.message || "Failed to adjust stock";
      setError(msg);
      showToast({ variant: "error", title: "Stock adjustment failed", message: msg });
    } finally {
      setAdjustingStock(false);
    }
  }

  const columns = [
    { key: "name", label: "Name", render: (med) => <strong>{med.name}</strong> },
    { key: "strengthForm", label: "Strength & Form", render: (med) => `${med.strength} ${med.form}` },
    { key: "allergyClassName", label: "Allergy Class", render: (med) => med.allergyClassName || "None" },
    {
      key: "stockQty",
      label: "Stock",
      render: (med) => {
        const isLow = Number(med.stockQty ?? 0) <= Number(med.reorderLevel ?? 0);
        return (
          <Badge
            status={isLow ? "LOW STOCK" : "ACTIVE"}
            label={isLow ? `LOW STOCK (${med.stockQty ?? 0})` : String(med.stockQty ?? 0)}
          />
        );
      },
    },
    { key: "reorderLevel", label: "Reorder", render: (med) => med.reorderLevel ?? 0 },
    { key: "unitPrice", label: "Price", render: (med) => `₹${med.unitPrice}` },
    {
      key: "expiry",
      label: "Expiry / Batch",
      render: (med) => `${med.expiryDate || "—"} ${med.batchNo ? `(${med.batchNo})` : ""}`,
    },
    ...(isAdmin
      ? [
          {
            key: "actions",
            label: "Actions",
            render: (med) => (
              <div className="inline-actions">
                <Button variant="secondary" size="sm" onClick={() => startEditMedicine(med)}>
                  Edit
                </Button>
                <Button variant="danger" size="sm" onClick={() => handleDeleteMedicine(med)}>
                  Delete
                </Button>
              </div>
            ),
          },
        ]
      : []),
  ];

  return (
    <div className="page-stack">
      <div className="page-header">
        <div>
          <h1>Pharmacy Inventory</h1>
          <p className="muted">
            {isAdmin
              ? "Manage clinic formulary, allergy class mappings, expiry tracking, and stock levels."
              : "Browse clinic medicines, unit pricing, allergy classes, and stock availability."}
          </p>
        </div>
        <div className="inline-actions" role="tablist" aria-label="Medicine inventory filter">
          <Button
            variant={filterMode === "all" ? "primary" : "secondary"}
            size="sm"
            onClick={() => {
              setFilterMode("all");
              refreshMedicines("all", searchTerm);
            }}
          >
            All Medicines
          </Button>
          <Button
            variant={filterMode === "low" ? "primary" : "secondary"}
            size="sm"
            onClick={() => {
              setFilterMode("low");
              refreshMedicines("low");
            }}
          >
            Low Stock
          </Button>
          <Button
            variant={filterMode === "expiring" ? "primary" : "secondary"}
            size="sm"
            onClick={() => {
              setFilterMode("expiring");
              refreshMedicines("expiring");
            }}
          >
            Expiring Soon
          </Button>
        </div>
      </div>

      {error && (
        <Alert variant="error" onDismiss={() => setError("")}>
          {error}
        </Alert>
      )}
      {success && (
        <Alert variant="success" onDismiss={() => setSuccess("")}>
          {success}
        </Alert>
      )}

      {isAdmin && (
        <div className="two-col-grid">
          <Card title={editingId ? `Edit Medicine #${editingId}` : "Add Medicine"} icon="pharmacy">
            <form className="patient-form-grid" onSubmit={handleSaveMedicine}>
              <FormField label="Medicine Name" required>
                {(props) => (
                  <input
                    {...props}
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="Amoxicillin"
                  />
                )}
              </FormField>

              <FormField label="Strength" required>
                {(props) => (
                  <input
                    {...props}
                    type="text"
                    required
                    value={form.strength}
                    onChange={(e) => setForm({ ...form, strength: e.target.value })}
                    placeholder="500mg"
                  />
                )}
              </FormField>

              <FormField label="Form" required>
                {(props) => (
                  <select {...props} value={form.form} onChange={(e) => setForm({ ...form, form: e.target.value })}>
                    <option value="Tablet">Tablet</option>
                    <option value="Capsule">Capsule</option>
                    <option value="Syrup">Syrup</option>
                    <option value="Injection">Injection</option>
                    <option value="Ointment">Ointment</option>
                    <option value="Drops">Drops</option>
                  </select>
                )}
              </FormField>

              <FormField label="Allergy Class">
                {(props) => (
                  <select
                    {...props}
                    value={form.allergyClassId}
                    onChange={(e) => setForm({ ...form, allergyClassId: e.target.value })}
                  >
                    <option value="">None / Non-allergenic</option>
                    {allergyClasses.map((cls) => (
                      <option key={cls.id} value={cls.id}>
                        {cls.name}
                      </option>
                    ))}
                  </select>
                )}
              </FormField>

              <FormField label="Stock Quantity" required>
                {(props) => (
                  <input
                    {...props}
                    type="number"
                    min="0"
                    required
                    value={form.stockQty}
                    onChange={(e) => setForm({ ...form, stockQty: e.target.value })}
                  />
                )}
              </FormField>

              <FormField label="Reorder Level" required>
                {(props) => (
                  <input
                    {...props}
                    type="number"
                    min="0"
                    required
                    value={form.reorderLevel}
                    onChange={(e) => setForm({ ...form, reorderLevel: e.target.value })}
                  />
                )}
              </FormField>

              <FormField label="Unit Price (₹)" required>
                {(props) => (
                  <input
                    {...props}
                    type="number"
                    min="0"
                    step="0.01"
                    required
                    value={form.unitPrice}
                    onChange={(e) => setForm({ ...form, unitPrice: e.target.value })}
                  />
                )}
              </FormField>

              <FormField label="Expiry Date">
                {(props) => (
                  <input
                    {...props}
                    type="date"
                    value={form.expiryDate}
                    onChange={(e) => setForm({ ...form, expiryDate: e.target.value })}
                  />
                )}
              </FormField>

              <FormField label="Batch No">
                {(props) => (
                  <input
                    {...props}
                    type="text"
                    value={form.batchNo}
                    onChange={(e) => setForm({ ...form, batchNo: e.target.value })}
                    placeholder="BATCH-2026-01"
                  />
                )}
              </FormField>

              <div className="form-actions">
                <Button type="submit" loading={saving} loadingText="Saving...">
                  {editingId ? "Update Medicine" : "Add Medicine"}
                </Button>
                {editingId && (
                  <Button
                    variant="secondary"
                    onClick={() => {
                      setEditingId(null);
                      setForm(INITIAL_MEDICINE_FORM);
                    }}
                  >
                    Cancel
                  </Button>
                )}
              </div>
            </form>
          </Card>

          <Card title="Adjust Stock" icon="pharmacy">
            <form className="patient-form-grid" onSubmit={handleAdjustStock}>
              <SearchableSelect
                label="Medicine *"
                value={stockMedId}
                onChange={setStockMedId}
                options={medicineOptions}
                placeholder="Select medicine..."
                emptyMessage="No medicines available"
                required
              />

              <FormField label="Quantity Change (+ / -)" required>
                {(props) => (
                  <input
                    {...props}
                    type="number"
                    required
                    value={stockDelta}
                    onChange={(e) => setStockDelta(e.target.value)}
                    placeholder="e.g. 25 or -5"
                  />
                )}
              </FormField>

              <FormField label="Reason" required>
                {(props) => (
                  <input
                    {...props}
                    type="text"
                    required
                    value={stockReason}
                    onChange={(e) => setStockReason(e.target.value)}
                    placeholder="Restock delivery / Dispensed / Expired"
                  />
                )}
              </FormField>

              <div className="form-actions">
                <Button
                  type="submit"
                  loading={adjustingStock}
                  loadingText="Saving..."
                  disabled={!stockMedId || stockDelta === ""}
                >
                  Apply Stock Adjustment
                </Button>
              </div>
            </form>
          </Card>
        </div>
      )}

      <Card
        title={`Medicine Formulary (${medicines.length})`}
        icon="pharmacy"
        actions={
          filterMode === "all" && (
            <form
              className="inline-actions"
              onSubmit={(e) => {
                e.preventDefault();
                refreshMedicines("all", searchTerm);
              }}
            >
              <input
                type="search"
                className="search-input"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search medicine name..."
                aria-label="Search medicines"
              />
              <Button type="submit" variant="secondary" size="sm">
                Search
              </Button>
            </form>
          )
        }
      >
        <DataTable
          loading={loading}
          rows={medicines}
          columns={columns}
          emptyTitle="No medicines found. Add one above."
        />
      </Card>
    </div>
  );
}
