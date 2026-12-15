import { useEffect, useState } from "react";
import { getClinicSettings, updateClinicSettings } from "../api/clinicSettingsApi";
import SkeletonLoader from "../components/SkeletonLoader";
import { Alert, Button, Card, FormField } from "../components/ui";
import { useToast } from "../components/ToastProvider";

export default function ClinicSettingsPage() {
  const { showToast } = useToast();

  const [form, setForm] = useState({
    name: "",
    address: "",
    phone: "",
    email: "",
    timezone: "Asia/Kolkata",
    logoPath: "",
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});

  useEffect(() => {
    let active = true;
    getClinicSettings()
      .then((data) => {
        if (!active || !data) return;
        setForm({
          name: data.name || "",
          address: data.address || "",
          phone: data.phone || "",
          email: data.email || "",
          timezone: data.timezone || "Asia/Kolkata",
          logoPath: data.logoPath || "",
        });
      })
      .catch((err) => {
        if (active) setError(err.message || "Failed to load clinic settings");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setSuccess("");
    const nextErrors = {};
    if (!form.name.trim()) nextErrors.name = "Clinic name is required.";
    if (!form.timezone.trim()) nextErrors.timezone = "Timezone is required.";
    setFieldErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSaving(true);
    try {
      const updated = await updateClinicSettings({
        name: form.name.trim(),
        address: form.address.trim() || null,
        phone: form.phone.trim() || null,
        email: form.email.trim() || null,
        timezone: form.timezone.trim(),
        logoPath: form.logoPath.trim() || null,
      });
      setForm({
        name: updated.name || form.name,
        address: updated.address || "",
        phone: updated.phone || "",
        email: updated.email || "",
        timezone: updated.timezone || form.timezone,
        logoPath: updated.logoPath || "",
      });
      const msg = "Clinic settings updated for prescriptions, receipts, and printed slips.";
      setSuccess(msg);
      showToast({ variant: "success", title: "Settings saved", message: msg });
    } catch (err) {
      const msg = err.message || "Failed to update clinic settings";
      setError(msg);
      showToast({ variant: "error", title: "Save failed", message: msg });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="page-stack">
      <div className="page-header">
        <div>
          <h1>Clinic Settings</h1>
          <p className="muted">
            Configure clinic letterhead details shown on prescription PDFs, receipts, and printed OPD slips.
          </p>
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

      <Card title="Clinic Profile & Letterhead" icon="clinic">
        {loading ? (
          <SkeletonLoader variant="form" fields={6} />
        ) : (
          <form className="patient-form-grid" onSubmit={handleSubmit} noValidate>
            <FormField label="Clinic Name" required error={fieldErrors.name}>
              {(props) => (
                <input
                  {...props}
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="MediFlow Outpatient Clinic"
                />
              )}
            </FormField>

            <FormField label="Phone">
              {(props) => (
                <input
                  {...props}
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  placeholder="+91-44-22334455"
                />
              )}
            </FormField>

            <FormField label="Contact Email">
              {(props) => (
                <input
                  {...props}
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="care@mediflow.local"
                />
              )}
            </FormField>

            <FormField label="Timezone" required error={fieldErrors.timezone}>
              {(props) => (
                <input
                  {...props}
                  type="text"
                  required
                  value={form.timezone}
                  onChange={(e) => setForm({ ...form, timezone: e.target.value })}
                  placeholder="Asia/Kolkata"
                />
              )}
            </FormField>

            <FormField label="Clinic Address" className="field-span-2">
              {(props) => (
                <input
                  {...props}
                  type="text"
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  placeholder="42 Anna Salai, Chennai 600002"
                />
              )}
            </FormField>

            <FormField label="Logo Path (optional)">
              {(props) => (
                <input
                  {...props}
                  type="text"
                  value={form.logoPath}
                  onChange={(e) => setForm({ ...form, logoPath: e.target.value })}
                  placeholder="/assets/clinic-logo.png"
                />
              )}
            </FormField>

            <div className="form-actions" style={{ gridColumn: "1 / -1" }}>
              <Button type="submit" loading={saving} loadingText="Saving...">
                Save Clinic Settings
              </Button>
            </div>
          </form>
        )}
      </Card>
    </div>
  );
}
