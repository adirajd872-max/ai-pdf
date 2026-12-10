'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AdminSidebar } from '@/components/AdminSidebar';
import { useToast } from '@/components/Providers';
import { ShieldAlert, Save, Loader2 } from 'lucide-react';

export default function AdminSettingsPage() {
  const router = useRouter();
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [name, setName] = useState('');
  const [organizationName, setOrganizationName] = useState('');
  const [logoUrl, setLogoUrl] = useState('');
  const [defaultTabSwitchLimit, setDefaultTabSwitchLimit] = useState(1);
  const [defaultFullscreen, setDefaultFullscreen] = useState(true);
  const [defaultBlockCopyPaste, setDefaultBlockCopyPaste] = useState(true);
  const [defaultDisableRightClk, setDefaultDisableRightClk] = useState(true);
  const [notifyOnSubmit, setNotifyOnSubmit] = useState(false);
  const [notificationEmail, setNotificationEmail] = useState('');

  useEffect(() => {
    fetch('/api/admin/auth/me')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!d?.admin) {
          router.push('/admin/login');
          return;
        }
        const a = d.admin;
        setName(a.name || '');
        setOrganizationName(a.organizationName || '');
        setLogoUrl(a.logoUrl || '');
        setDefaultTabSwitchLimit(a.defaultTabSwitchLimit ?? 1);
        setDefaultFullscreen(a.defaultFullscreen ?? true);
        setDefaultBlockCopyPaste(a.defaultBlockCopyPaste ?? true);
        setDefaultDisableRightClk(a.defaultDisableRightClk ?? true);
        setNotifyOnSubmit(a.notifyOnSubmit ?? false);
        setNotificationEmail(a.notificationEmail || '');
      })
      .finally(() => setLoading(false));
  }, [router]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch('/api/admin/settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          organizationName,
          logoUrl: logoUrl || null,
          defaultTabSwitchLimit: Number(defaultTabSwitchLimit),
          defaultFullscreen,
          defaultBlockCopyPaste,
          defaultDisableRightClk,
          notifyOnSubmit,
          notificationEmail: notificationEmail || null,
        }),
      });
      if (res.ok) {
        toast('Settings saved successfully', 'success');
      } else {
        toast('Failed to save settings', 'error');
      }
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="min-h-screen flex items-center justify-center text-slate-500">Loading settings...</div>;
  }

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-slate-950">
      <AdminSidebar adminName={name} orgName={organizationName} />

      <main className="flex-1 p-6 lg:p-10 max-w-4xl">
        <h1 className="text-2xl font-bold mb-1">Platform &amp; Proctoring Settings</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mb-6">
          Configure default proctoring rules, branding, and email notifications for new tests.
        </p>

        <div className="mb-6 p-4 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 flex gap-3 text-sm text-amber-900 dark:text-amber-200">
          <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5" />
          <div>
            <strong>Soft Proctoring Limitation:</strong> Browser-based controls (fullscreen
            enforcement, tab-switch/blur detection, right-click &amp; copy-paste blocking, and
            DevTools shortcut deterrence) act as <em>soft proctoring</em>. Web browsers cannot
            block OS/device-level actions such as incoming phone calls, hardware screenshots, or
            secondary devices.
          </div>
        </div>

        <form onSubmit={handleSave} className="space-y-6">
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
            <h2 className="font-bold text-lg">Branding &amp; Conductor Profile</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold mb-1.5">Conductor Name</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1.5">Organization / Test Brand Name</label>
                <input
                  type="text"
                  value={organizationName}
                  onChange={(e) => setOrganizationName(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1.5">Brand Logo URL (Optional)</label>
              <input
                type="url"
                value={logoUrl}
                onChange={(e) => setLogoUrl(e.target.value)}
                placeholder="https://example.com/logo.png"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              />
            </div>
          </section>

          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
            <h2 className="font-bold text-lg">Default Soft Proctoring Rules</h2>
            <div>
              <label className="block text-xs font-semibold mb-1.5">
                Tab-Switch Warnings Before Auto-Submit (1 = warn on 1st, auto-submit on 2nd)
              </label>
              <input
                type="number"
                min={0}
                max={10}
                value={defaultTabSwitchLimit}
                onChange={(e) => setDefaultTabSwitchLimit(Number(e.target.value))}
                className="w-32 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              />
            </div>
            <div className="space-y-2.5 pt-2">
              <label className="flex items-center gap-3 text-sm cursor-pointer">
                <input
                  type="checkbox"
                  checked={defaultFullscreen}
                  onChange={(e) => setDefaultFullscreen(e.target.checked)}
                  className="rounded border-slate-300 text-indigo-600"
                />
                Enforce Fullscreen Mode during exam
              </label>
              <label className="flex items-center gap-3 text-sm cursor-pointer">
                <input
                  type="checkbox"
                  checked={defaultBlockCopyPaste}
                  onChange={(e) => setDefaultBlockCopyPaste(e.target.checked)}
                  className="rounded border-slate-300 text-indigo-600"
                />
                Block Copy, Paste, and Text Selection
              </label>
              <label className="flex items-center gap-3 text-sm cursor-pointer">
                <input
                  type="checkbox"
                  checked={defaultDisableRightClk}
                  onChange={(e) => setDefaultDisableRightClk(e.target.checked)}
                  className="rounded border-slate-300 text-indigo-600"
                />
                Disable Right-Click Context Menu &amp; DevTools Shortcuts
              </label>
            </div>
          </section>

          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
            <h2 className="font-bold text-lg">Notification Email Settings</h2>
            <label className="flex items-center gap-3 text-sm cursor-pointer">
              <input
                type="checkbox"
                checked={notifyOnSubmit}
                onChange={(e) => setNotifyOnSubmit(e.target.checked)}
                className="rounded border-slate-300 text-indigo-600"
              />
              Send confirmation email to students on test submission (requires SMTP env vars)
            </label>
            <div>
              <label className="block text-xs font-semibold mb-1.5">Conductor Notification Email</label>
              <input
                type="email"
                value={notificationEmail}
                onChange={(e) => setNotificationEmail(e.target.value)}
                placeholder="results@academy.edu"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              />
            </div>
          </section>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold disabled:opacity-60"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            Save Settings
          </button>
        </form>
      </main>
    </div>
  );
}
