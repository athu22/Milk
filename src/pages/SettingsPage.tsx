import React, { useEffect, useState } from 'react';
import { Cloud, Database, RotateCcw, Save, Trash2 } from 'lucide-react';
import type { DairySettings, FirebaseConfig } from '../types/dairy';
import { useDairy } from '../context/DairyContext';
import {
  getActiveFirebaseConfig,
  saveRuntimeFirebaseConfig,
} from '../lib/firebase';
import { Button, Card, ConfirmDialog, LoadingState } from '../components/ui';

export const SettingsPage: React.FC = () => {
  const {
    settings,
    storageMode,
    updateSettings,
    refreshData,
    resetToSampleData,
    clearAllRecords,
    showToast,
    loading,
    saving,
  } = useDairy();

  const [form, setForm] = useState<DairySettings>(settings);
  const [fbConfig, setFbConfig] = useState<FirebaseConfig>({
    apiKey: '',
    authDomain: '',
    projectId: '',
    storageBucket: '',
    messagingSenderId: '',
    appId: '',
  });
  const [configSource, setConfigSource] = useState<'env' | 'settings' | 'none'>('none');

  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);

  useEffect(() => {
    setForm(settings);
  }, [settings]);

  useEffect(() => {
    const active = getActiveFirebaseConfig();
    setConfigSource(active.source);
    if (active.config) {
      setFbConfig(active.config);
    }
  }, [storageMode]);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateSettings({
      ...form,
      defaultCowRate: Math.max(0, Number(form.defaultCowRate) || 0),
      defaultBuffaloRate: Math.max(0, Number(form.defaultBuffaloRate) || 0),
      defaultMixedRate: Math.max(0, Number(form.defaultMixedRate) || 0),
    });
  };

  const handleSaveFirebase = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fbConfig.apiKey.trim() || !fbConfig.projectId.trim()) {
      showToast('Please enter at least Firebase API Key and Project ID.', 'error');
      return;
    }
    await saveRuntimeFirebaseConfig({
      apiKey: fbConfig.apiKey.trim(),
      authDomain:
        fbConfig.authDomain.trim() || `${fbConfig.projectId.trim()}.firebaseapp.com`,
      projectId: fbConfig.projectId.trim(),
      storageBucket:
        fbConfig.storageBucket.trim() || `${fbConfig.projectId.trim()}.appspot.com`,
      messagingSenderId: fbConfig.messagingSenderId.trim(),
      appId: fbConfig.appId.trim(),
    });
    await refreshData();
    showToast('Firebase configuration updated.');
  };

  const handleDisconnectFirebase = async () => {
    await saveRuntimeFirebaseConfig(null);
    setFbConfig({
      apiKey: '',
      authDomain: '',
      projectId: '',
      storageBucket: '',
      messagingSenderId: '',
      appId: '',
    });
    await refreshData();
    showToast('Switched back to local browser storage.');
  };

  if (loading) {
    return <LoadingState />;
  }

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Settings</h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Manage your dairy business details, default milk rates, and Firebase storage.
        </p>
      </div>

      {/* Dairy Business Details */}
      <Card className="p-5 sm:p-6">
        <h2 className="text-base font-semibold text-slate-900 mb-4">Dairy Business Profile</h2>
        <form onSubmit={handleSaveSettings} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Dairy Name
              </label>
              <input
                type="text"
                value={form.dairyName}
                onChange={(e) => setForm({ ...form, dairyName: e.target.value })}
                className="w-full h-11 px-3 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-green-600/20"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Owner Name
              </label>
              <input
                type="text"
                value={form.ownerName}
                onChange={(e) => setForm({ ...form, ownerName: e.target.value })}
                className="w-full h-11 px-3 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-green-600/20"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Phone Number
              </label>
              <input
                type="tel"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="w-full h-11 px-3 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-green-600/20"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Currency Symbol
              </label>
              <input
                type="text"
                value={form.currency}
                onChange={(e) => setForm({ ...form, currency: e.target.value })}
                placeholder="₹"
                className="w-full h-11 px-3 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-green-600/20"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Business Address
            </label>
            <input
              type="text"
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              className="w-full h-11 px-3 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-green-600/20"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Default Cow Rate ({form.currency}/L)
              </label>
              <input
                type="number"
                step="0.5"
                value={form.defaultCowRate}
                onChange={(e) =>
                  setForm({ ...form, defaultCowRate: Number(e.target.value) || 0 })
                }
                className="w-full h-11 px-3 rounded-lg border border-slate-200 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-green-600/20"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Default Buffalo Rate ({form.currency}/L)
              </label>
              <input
                type="number"
                step="0.5"
                value={form.defaultBuffaloRate}
                onChange={(e) =>
                  setForm({ ...form, defaultBuffaloRate: Number(e.target.value) || 0 })
                }
                className="w-full h-11 px-3 rounded-lg border border-slate-200 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-green-600/20"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Default Mixed Rate ({form.currency}/L)
              </label>
              <input
                type="number"
                step="0.5"
                value={form.defaultMixedRate}
                onChange={(e) =>
                  setForm({ ...form, defaultMixedRate: Number(e.target.value) || 0 })
                }
                className="w-full h-11 px-3 rounded-lg border border-slate-200 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-green-600/20"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                UPI ID (Shown on Bills)
              </label>
              <input
                type="text"
                value={form.upiId}
                onChange={(e) => setForm({ ...form, upiId: e.target.value })}
                placeholder="yourdairy@upi"
                className="w-full h-11 px-3 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-green-600/20"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Bill Footer Note
              </label>
              <input
                type="text"
                value={form.invoiceNote}
                onChange={(e) => setForm({ ...form, invoiceNote: e.target.value })}
                className="w-full h-11 px-3 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-green-600/20"
              />
            </div>
          </div>

          <div className="pt-2">
            <Button type="submit" disabled={saving}>
              <Save className="w-4 h-4" />
              {saving ? 'Saving...' : 'Save Business Settings'}
            </Button>
          </div>
        </form>
      </Card>

      {/* Firebase Cloud Storage */}
      <Card className="p-5 sm:p-6 space-y-4">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-lg bg-green-50 text-green-700 flex items-center justify-center shrink-0">
              <Cloud className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Firebase Cloud Storage (Firestore)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Current Mode:{' '}
                <span className="font-semibold text-slate-800">
                  {storageMode === 'firebase'
                    ? 'Connected to Firebase Firestore'
                    : 'Local Browser Storage (Offline Ready)'}
                </span>
              </p>
            </div>
          </div>
        </div>

        {configSource === 'env' ? (
          <div className="px-4 py-3 rounded-lg bg-green-50 border border-green-200 text-xs text-green-900">
            Firebase credentials are loaded from your project <code>.env</code> file (Project ID:{' '}
            <strong>{fbConfig.projectId}</strong>).
          </div>
        ) : (
          <form onSubmit={handleSaveFirebase} className="space-y-3">
            <p className="text-xs text-slate-600">
              Add your Firebase Web App details below (or set <code>VITE_FIREBASE_*</code> in{' '}
              <code>.env</code>) to store customers, daily milk entries, bills, and payments in
              Cloud Firestore.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                value={fbConfig.apiKey}
                onChange={(e) => setFbConfig({ ...fbConfig, apiKey: e.target.value })}
                placeholder="Firebase API Key"
                className="h-10 px-3 rounded-lg border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-green-600/20"
              />
              <input
                type="text"
                value={fbConfig.projectId}
                onChange={(e) => setFbConfig({ ...fbConfig, projectId: e.target.value })}
                placeholder="Firebase Project ID"
                className="h-10 px-3 rounded-lg border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-green-600/20"
              />
              <input
                type="text"
                value={fbConfig.authDomain}
                onChange={(e) => setFbConfig({ ...fbConfig, authDomain: e.target.value })}
                placeholder="Auth Domain (optional)"
                className="h-10 px-3 rounded-lg border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-green-600/20"
              />
              <input
                type="text"
                value={fbConfig.appId}
                onChange={(e) => setFbConfig({ ...fbConfig, appId: e.target.value })}
                placeholder="App ID (optional)"
                className="h-10 px-3 rounded-lg border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-green-600/20"
              />
            </div>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <Button type="submit" size="sm">
                Connect Firebase
              </Button>
              {configSource === 'settings' && (
                <Button type="button" size="sm" variant="outline" onClick={handleDisconnectFirebase}>
                  Use Local Storage Instead
                </Button>
              )}
            </div>
          </form>
        )}
      </Card>

      {/* Data Tools */}
      <Card className="p-5 sm:p-6">
        <div className="flex items-start gap-3 mb-4">
          <div className="w-10 h-10 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
            <Database className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-900">Sample & Reset Tools</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Load example dairy data to try out features or start fresh with an empty ledger.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Button variant="outline" onClick={() => setConfirmResetOpen(true)}>
            <RotateCcw className="w-4 h-4" />
            Load Sample Data
          </Button>
          <Button
            variant="outline"
            className="text-red-600 border-red-200 hover:bg-red-50"
            onClick={() => setConfirmClearOpen(true)}
          >
            <Trash2 className="w-4 h-4" />
            Clear All Records
          </Button>
        </div>
      </Card>

      <ConfirmDialog
        open={confirmResetOpen}
        onClose={() => setConfirmResetOpen(false)}
        title="Load Sample Data"
        message="This will replace current customers, entries, bills, and payments with sample demo data."
        confirmLabel="Load Sample Data"
        danger={false}
        onConfirm={() => void resetToSampleData()}
      />

      <ConfirmDialog
        open={confirmClearOpen}
        onClose={() => setConfirmClearOpen(false)}
        title="Clear All Records"
        message="This will permanently delete all customers, milk entries, bills, and payments so you can start with a clean slate."
        confirmLabel="Clear Everything"
        onConfirm={() => void clearAllRecords()}
      />
    </div>
  );
};
