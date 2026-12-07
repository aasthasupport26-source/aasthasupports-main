import { createFileRoute, Navigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { Loader2, Save } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import {
  DEFAULT_SITE_SETTINGS,
  getSiteSettings,
  saveSiteSettings,
  type SiteSettings,
} from "@/lib/site-settings.functions";

export const Route = createFileRoute("/admin/settings")({
  component: AdminSettings,
});

function AdminSettings() {
  const { customer, loading, isAdmin, accessToken } = useAuth();
  const [settings, setSettings] = useState<SiteSettings>(DEFAULT_SITE_SETTINGS);
  const [loadingSettings, setLoadingSettings] = useState(true);
  const [saving, setSaving] = useState(false);
  const getSettings = useServerFn(getSiteSettings);
  const saveSettings = useServerFn(saveSiteSettings);

  useEffect(() => {
    getSettings()
      .then(setSettings)
      .catch(() => toast.error("Could not load site settings"))
      .finally(() => setLoadingSettings(false));
  }, [getSettings]);

  const handleSave = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!accessToken) {
      toast.error("Your admin session has expired. Sign in again.");
      return;
    }
    setSaving(true);
    try {
      const saved = await saveSettings({ data: { ...settings, accessToken } });
      setSettings(saved);
      toast.success("Site settings saved");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save site settings");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-maroon" />
      </div>
    );
  }

  if (!customer || !isAdmin) {
    return <Navigate to="/auth" />;
  }

  return (
    <section className="max-w-3xl space-y-6">
      <div>
        <h1 className="font-display text-3xl text-maroon-deep mb-2">Site Settings</h1>
        <p className="text-sm text-muted-foreground">
          Manage the announcement and support number shown to visitors.
        </p>
      </div>
      <form
        onSubmit={handleSave}
        className="space-y-5 rounded-xl border border-gold/20 bg-white p-6"
      >
        <label className="block space-y-2">
          <span className="text-sm font-medium text-maroon-deep">Announcement bar</span>
          <input
            value={settings.announcement}
            onChange={(event) => setSettings({ ...settings, announcement: event.target.value })}
            maxLength={160}
            disabled={loadingSettings || saving}
            className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
          />
          <span className="block text-xs text-muted-foreground">Up to 160 characters</span>
        </label>
        <label className="block space-y-2">
          <span className="text-sm font-medium text-maroon-deep">Customer support phone</span>
          <input
            type="tel"
            value={settings.supportPhone}
            onChange={(event) => setSettings({ ...settings, supportPhone: event.target.value })}
            maxLength={24}
            disabled={loadingSettings || saving}
            className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
          />
          <span className="block text-xs text-muted-foreground">
            Include country code, for example +91 82876 70827
          </span>
        </label>
        <button
          type="submit"
          disabled={loadingSettings || saving}
          className="inline-flex items-center gap-2 rounded-md bg-maroon-deep px-4 py-2 text-sm font-medium text-cream transition hover:bg-maroon disabled:opacity-50"
        >
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          Save settings
        </button>
      </form>
    </section>
  );
}
