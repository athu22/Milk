import React, { useEffect, useState } from 'react';
import type { Customer, CustomerStatus, MilkType } from '../types/dairy';
import { useDairy } from '../context/DairyContext';
import { Button, Modal } from './ui';

interface CustomerFormModalProps {
  open: boolean;
  onClose: () => void;
  editingCustomer?: Customer | null;
  onSaved?: (customer: Customer) => void;
}

export const CustomerFormModal: React.FC<CustomerFormModalProps> = ({
  open,
  onClose,
  editingCustomer,
  onSaved,
}) => {
  const { settings, saveCustomer, saving } = useDairy();

  const [name, setName] = useState('');
  const [mobile, setMobile] = useState('');
  const [milkType, setMilkType] = useState<MilkType>('Cow');
  const [defaultMorningQty, setDefaultMorningQty] = useState('1');
  const [defaultEveningQty, setDefaultEveningQty] = useState('0');
  const [rate, setRate] = useState(String(settings.defaultCowRate));
  const [openingBalance, setOpeningBalance] = useState('0');
  const [status, setStatus] = useState<CustomerStatus>('Active');
  const [address, setAddress] = useState('');
  const [formError, setFormError] = useState('');

  useEffect(() => {
    if (!open) return;
    setFormError('');
    if (editingCustomer) {
      setName(editingCustomer.name);
      setMobile(editingCustomer.mobile);
      setMilkType(editingCustomer.milkType);
      setDefaultMorningQty(String(editingCustomer.defaultMorningQty));
      setDefaultEveningQty(String(editingCustomer.defaultEveningQty));
      setRate(String(editingCustomer.rate));
      setOpeningBalance(String(editingCustomer.openingBalance || 0));
      setStatus(editingCustomer.status);
      setAddress(editingCustomer.address || '');
    } else {
      setName('');
      setMobile('');
      setMilkType('Cow');
      setDefaultMorningQty('1');
      setDefaultEveningQty('0');
      setRate(String(settings.defaultCowRate));
      setOpeningBalance('0');
      setStatus('Active');
      setAddress('');
    }
  }, [open, editingCustomer, settings.defaultCowRate]);

  const handleMilkTypeChange = (nextType: MilkType) => {
    setMilkType(nextType);
    if (!editingCustomer) {
      if (nextType === 'Cow') setRate(String(settings.defaultCowRate));
      if (nextType === 'Buffalo') setRate(String(settings.defaultBuffaloRate));
      if (nextType === 'Mixed') setRate(String(settings.defaultMixedRate));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (!name.trim()) {
      setFormError('Please enter the customer name.');
      return;
    }
    if (!mobile.trim() || mobile.trim().length < 7) {
      setFormError('Please enter a valid mobile number.');
      return;
    }
    const parsedRate = Number(rate);
    if (!Number.isFinite(parsedRate) || parsedRate <= 0) {
      setFormError('Please enter a valid milk rate per liter.');
      return;
    }

    const saved = await saveCustomer({
      id: editingCustomer?.id,
      name: name.trim(),
      mobile: mobile.trim(),
      milkType,
      defaultMorningQty: Math.max(0, Number(defaultMorningQty) || 0),
      defaultEveningQty: Math.max(0, Number(defaultEveningQty) || 0),
      rate: parsedRate,
      openingBalance: Math.max(0, Number(openingBalance) || 0),
      status,
      address: address.trim(),
    });
    onSaved?.(saved);
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editingCustomer ? 'Edit Customer' : 'Add New Customer'}
      subtitle="Enter basic details to start daily milk tracking."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {formError && (
          <div className="px-3 py-2 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
            {formError}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Customer Name <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Rajesh Sharma"
              className="w-full h-11 px-3 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-green-600/20 focus:border-green-600"
              autoFocus
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Mobile Number <span className="text-red-500">*</span>
            </label>
            <input
              type="tel"
              value={mobile}
              onChange={(e) => setMobile(e.target.value)}
              placeholder="e.g. 9876543210"
              className="w-full h-11 px-3 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-green-600/20 focus:border-green-600"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Milk Type</label>
            <div className="grid grid-cols-3 gap-1.5">
              {(['Cow', 'Buffalo', 'Mixed'] as MilkType[]).map((type) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => handleMilkTypeChange(type)}
                  className={`h-11 rounded-lg text-xs font-medium border cursor-pointer transition-colors ${
                    milkType === type
                      ? 'bg-green-700 text-white border-green-700'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {type}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Rate per Liter ({settings.currency}) <span className="text-red-500">*</span>
            </label>
            <input
              type="number"
              step="0.5"
              min="0"
              value={rate}
              onChange={(e) => setRate(e.target.value)}
              placeholder="60"
              className="w-full h-11 px-3 rounded-lg border border-slate-200 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-green-600/20 focus:border-green-600"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3.5">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Usual Morning (L)
            </label>
            <input
              type="number"
              step="0.25"
              min="0"
              value={defaultMorningQty}
              onChange={(e) => setDefaultMorningQty(e.target.value)}
              placeholder="1"
              className="w-full h-11 px-3 rounded-lg border border-slate-200 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-green-600/20 focus:border-green-600"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Usual Evening (L)
            </label>
            <input
              type="number"
              step="0.25"
              min="0"
              value={defaultEveningQty}
              onChange={(e) => setDefaultEveningQty(e.target.value)}
              placeholder="0"
              className="w-full h-11 px-3 rounded-lg border border-slate-200 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-green-600/20 focus:border-green-600"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Previous Balance ({settings.currency})
            </label>
            <input
              type="number"
              step="1"
              min="0"
              value={openingBalance}
              onChange={(e) => setOpeningBalance(e.target.value)}
              placeholder="0"
              className="w-full h-11 px-3 rounded-lg border border-slate-200 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-green-600/20 focus:border-green-600"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Status</label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as CustomerStatus)}
              className="w-full h-11 px-3 rounded-lg border border-slate-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-green-600/20 focus:border-green-600"
            >
              <option value="Active">Active</option>
              <option value="Paused">Paused</option>
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            Address / House No. (Optional)
          </label>
          <input
            type="text"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="e.g. A-12 Rose Apartments"
            className="w-full h-11 px-3 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-green-600/20 focus:border-green-600"
          />
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
          <Button variant="outline" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" disabled={saving}>
            {saving ? 'Saving...' : editingCustomer ? 'Save Changes' : 'Save Customer'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};
