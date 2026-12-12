import { useEffect, useState } from 'react';
import { FiEdit2, FiPlus } from 'react-icons/fi';
import toast from 'react-hot-toast';
import API from '../../services/api';
import Loader from '../../components/common/Loader';
import Pagination from '../../components/common/Pagination';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import { AdminPage, AdminHeader, Panel, DataTable, EmptyRow } from '../../components/admin/AdminUI';

const EMPTY_FORM = { name: '', email: '', phone: '', city: '', password: '' };

function AdminRiders() {
  const [riders,  setRiders]  = useState([]);
  const [loading, setLoading] = useState(true);
  const [page,    setPage]    = useState(1);
  const [pages,   setPages]   = useState(1);

  const [showForm, setShowForm] = useState(false);
  const [editing,  setEditing]  = useState(null);   // rider jise badal rahe hain (null = naya rider)
  const [form,     setForm]     = useState(EMPTY_FORM);
  const [saving,   setSaving]   = useState(false);
  const [toToggle, setToToggle] = useState(null);   // rider jise band/chalu karna hai

  const [reload, setReload] = useState(0);      // badalne par list dobara aati hai

  useEffect(() => {
    const fetchRiders = async () => {
      try {
        setLoading(true);
        const { data } = await API.get(`/riders?page=${page}&limit=10`);
        setRiders(data.riders || []);
        setPages(data.pages || 1);
      } catch (error) {
        console.error(error);
        toast.error('Could not load riders');
      } finally {
        setLoading(false);
      }
    };
    fetchRiders();
  }, [page, reload]);

  const setField = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setShowForm(true);
  };

  const openEdit = (rider) => {
    setEditing(rider);
    setForm({ name: rider.name, email: rider.email, phone: rider.phone || '', city: rider.city || '', password: '' });
    setShowForm(true);
  };

  const closeForm = () => {
    setShowForm(false);
    setEditing(null);
    setForm(EMPTY_FORM);
  };

  const submit = async (e) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      if (editing) {
        const body = { name: form.name, phone: form.phone, city: form.city };
        if (form.password) body.password = form.password;
        await API.put(`/riders/${editing._id}`, body);
        toast.success('Rider updated');
      } else {
        await API.post('/riders', form);
        toast.success('Rider created');
      }
      closeForm();
      if (!editing && page !== 1) setPage(1); else setReload((n) => n + 1);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Could not save rider');
    } finally {
      setSaving(false);
    }
  };

  const confirmToggle = async () => {
    const rider = toToggle;
    setToToggle(null);
    try {
      await API.put(`/riders/${rider._id}`, { isActive: !rider.isActive });
      setRiders((prev) => prev.map((r) => (r._id === rider._id ? { ...r, isActive: !rider.isActive } : r)));
      toast.success(rider.isActive ? 'Rider disabled' : 'Rider enabled');
    } catch (error) {
      toast.error(error.response?.data?.message || 'Could not update rider');
    }
  };

  if (loading && riders.length === 0) return <Loader />;

  return (
    <AdminPage narrow>
      <AdminHeader
        title="Riders"
        subtitle="Delivery riders. A rider sees only orders from their own city."
        actions={!showForm && (
          <button type="button" onClick={openCreate} className="btn-primary btn-sm">
            <FiPlus size={14} /> Add rider
          </button>
        )}
      />

      {showForm && (
        <div className="mb-6">
          <Panel title={editing ? `Edit ${editing.name}` : 'New rider'}>
            <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="rider-name" className="label">Name</label>
                <input id="rider-name" className="input" value={form.name} onChange={setField('name')} required />
              </div>
              <div>
                <label htmlFor="rider-email" className="label">Email (used to log in)</label>
                <input id="rider-email" type="email" className="input" value={form.email} onChange={setField('email')} disabled={!!editing} required />
              </div>
              <div>
                <label htmlFor="rider-phone" className="label">Phone</label>
                <input id="rider-phone" className="input" value={form.phone} onChange={setField('phone')} placeholder="0300 1234567" required />
              </div>
              <div>
                <label htmlFor="rider-city" className="label">City</label>
                <input id="rider-city" className="input" value={form.city} onChange={setField('city')} placeholder="Karachi" required />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="rider-password" className="label">
                  {editing ? 'New password (leave empty to keep the old one)' : 'Temporary password'}
                </label>
                <input
                  id="rider-password"
                  type="text"
                  autoComplete="off"
                  className="input"
                  value={form.password}
                  onChange={setField('password')}
                  minLength={6}
                  required={!editing}
                />
                <p className="mt-1 text-xs text-slate-500">Give this to the rider yourself. At least 6 characters.</p>
              </div>
              <div className="flex gap-2 sm:col-span-2">
                <button type="submit" disabled={saving} className="btn-primary btn-sm">
                  {saving ? 'Saving...' : editing ? 'Save changes' : 'Create rider'}
                </button>
                <button type="button" onClick={closeForm} className="btn-secondary btn-sm">Cancel</button>
              </div>
            </form>
          </Panel>
        </div>
      )}

      <Panel flush>
        <DataTable
          minWidth={0}
          columns={[
            { label: 'Rider' }, { label: 'City' }, { label: 'Phone', hideOnMobile: true }, { label: 'Status' }, { label: '', align: 'right' },
          ]}
        >
          {riders.length > 0 ? riders.map((rider) => (
            <tr key={rider._id} className="hover:bg-slate-50">
              <td className="px-4 py-3">
                <p className="font-medium text-slate-900">{rider.name}</p>
                <p className="break-all text-xs text-slate-500">{rider.email}</p>
              </td>
              <td className="px-4 py-3 text-slate-600">{rider.city || '—'}</td>
              <td className="hidden px-4 py-3 text-slate-600 sm:table-cell">{rider.phone || '—'}</td>
              <td className="px-4 py-3">
                <span className={`inline-block rounded px-2 py-0.5 text-xs font-medium ${
                  rider.isActive ? 'bg-brand-100 text-brand-800' : 'bg-slate-100 text-slate-500'
                }`}>
                  {rider.isActive ? 'Active' : 'Disabled'}
                </span>
              </td>
              <td className="px-4 py-3 text-right">
                <div className="flex items-center justify-end gap-1">
                  <button
                    type="button"
                    onClick={() => openEdit(rider)}
                    aria-label={`Edit ${rider.name}`}
                    className="rounded-md p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                  >
                    <FiEdit2 size={16} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setToToggle(rider)}
                    className="rounded-md px-2 py-1.5 text-xs font-medium text-slate-500 transition hover:bg-slate-100 hover:text-slate-800"
                  >
                    {rider.isActive ? 'Disable' : 'Enable'}
                  </button>
                </div>
              </td>
            </tr>
          )) : <EmptyRow cols={5} text="No riders yet. Add the first one." />}
        </DataTable>
      </Panel>

      <Pagination page={page} totalPages={pages} onChange={setPage} />

      <ConfirmDialog
        open={!!toToggle}
        title={toToggle?.isActive ? 'Disable this rider?' : 'Enable this rider?'}
        message={toToggle?.isActive
          ? `${toToggle?.name} will be logged out and cannot sign in until you enable the account again.`
          : `${toToggle?.name} will be able to sign in again.`}
        confirmLabel={toToggle?.isActive ? 'Disable' : 'Enable'}
        cancelLabel="Cancel"
        danger={!!toToggle?.isActive}
        onConfirm={confirmToggle}
        onClose={() => setToToggle(null)}
      />
    </AdminPage>
  );
}

export default AdminRiders;
