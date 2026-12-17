import { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { FiRefreshCw, FiTruck, FiMapPin, FiBox, FiDollarSign } from 'react-icons/fi';
import toast from 'react-hot-toast';
import API from '../../services/api';
import { selectUser } from '../../redux/slices/authSlice';
import EmptyState from '../../components/common/EmptyState';
import Loader from '../../components/common/Loader';
import Pagination from '../../components/common/Pagination';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import FailDialog from '../../components/rider/FailDialog';
import RiderOrderCard from '../../components/rider/RiderOrderCard';

const TABS = [
  { key: 'mine',      label: 'My deliveries' },
  { key: 'available', label: 'Available' },
  { key: 'done',      label: 'Done' },
];
const EMPTY_TEXT = {
  mine:      'Accept an order from the Available tab and it will show up here.',
  available: 'No new orders in your city right now. This list refreshes by itself.',
  done:      'Delivered and failed orders will be listed here.',
};
const REFRESH_MS = 30000;

// Rider ka page: apne shehar ke naye orders, apni chal rahi deliveries, aur purani.
function RiderHome() {
  const rider = useSelector(selectUser)?.user;
  const [tab, setTab] = useState('mine');
  const [page, setPage] = useState(1);
  const [reload, setReload] = useState(0);
  const [data, setData] = useState(null);          // { tab, page, orders, pages }
  const [loadFailed, setLoadFailed] = useState(false);
  const [updatedAt, setUpdatedAt] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [confirm, setConfirm] = useState(null);    // { order, action } deliver / give back ke liye
  const [failing, setFailing] = useState(null);    // order jis ki delivery fail likhni hai

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const res = await API.get(`/rider/orders?tab=${tab}&page=${page}&limit=20`);
        if (!cancelled) { setData({ tab, page, orders: res.data.orders || [], pages: res.data.pages || 1 }); setLoadFailed(false); setUpdatedAt(new Date()); }
      } catch (error) {
        console.error(error);
        if (!cancelled) setLoadFailed(true);
      }
    };
    load();
    return () => { cancelled = true; };
  }, [tab, page, reload]);

  // Har 30 second mein khud naya data (jab page nazar aa raha ho aur koi popup khula na ho)
  useEffect(() => {
    const id = setInterval(() => {
      if (document.visibilityState === 'visible' && !confirm && !failing) setReload((n) => n + 1);
    }, REFRESH_MS);
    return () => clearInterval(id);
  }, [confirm, failing]);

  const switchTab = (key) => {
    setTab(key);
    setPage(1);
  };

  const run = async (order, action, body) => {
    if (busyId) return;
    setBusyId(order._id);
    try {
      await API.put(`/rider/orders/${order._id}/${action}`, body);
      toast.success({
        accept: 'Order accepted', release: 'Order given back', pickup: 'Marked as picked up',
        out: 'Marked out for delivery', deliver: 'Marked as delivered', fail: 'Marked as failed',
      }[action]);
      // Accept ke baad order "My deliveries" mein hota hai
      if (action === 'accept' && tab === 'available') switchTab('mine');
      else setReload((n) => n + 1);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Something went wrong');
      setReload((n) => n + 1);   // shayad order badal chuka hai: list taaza karo
    } finally {
      setBusyId(null);
    }
  };

  const onAction = (order, action) => {
    if (action === 'deliver' || action === 'release') setConfirm({ order, action });
    else if (action === 'fail') setFailing(order);
    else run(order, action);
  };

  const ready = data && data.tab === tab && data.page === page;
  const orders = ready ? data.orders : [];
  const cash = orders.reduce((n, o) => n + (Number(o.collectAmount) || 0), 0);

  return (
    <div className="container-page py-6 sm:py-8">
      <section className="relative overflow-hidden rounded-2xl bg-brand-800 p-5 text-on-brand shadow-card sm:p-6">
        <span className="pointer-events-none absolute -right-8 -top-10 h-40 w-40 rounded-full bg-on-brand/10" aria-hidden="true" />
        <span className="pointer-events-none absolute -bottom-12 right-16 h-28 w-28 rounded-full bg-on-brand/5" aria-hidden="true" />
        <div className="relative flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-sm opacity-80">Rider</p>
            <h1 className="font-display text-2xl font-semibold text-on-brand sm:text-3xl">Hello, {rider?.name}</h1>
            <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-on-brand/15 px-3 py-1 text-sm text-on-brand">
              <FiMapPin size={14} />
              {rider?.rider?.city ? rider.rider.city : 'No city set. Ask the admin.'}
            </p>
          </div>
          <div className="flex flex-col items-end gap-1.5">
            {updatedAt && <span className="text-xs opacity-75">Updated {updatedAt.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}</span>}
            <button type="button" onClick={() => setReload((n) => n + 1)} className="inline-flex items-center gap-1.5 rounded-lg bg-on-brand/15 text-on-brand px-3 py-1.5 text-sm font-medium transition hover:bg-on-brand/25">
              <FiRefreshCw size={14} /> Refresh
            </button>
          </div>
        </div>
      </section>

      <div className="mt-5 grid grid-cols-3 gap-1 rounded-xl bg-surface p-1 ring-1 ring-line" role="tablist">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={tab === t.key}
            onClick={() => switchTab(t.key)}
            className={`rounded-lg px-2 py-2.5 text-sm font-medium transition ${
              tab === t.key ? 'bg-paper text-brand-800 shadow-card' : 'text-ink-soft hover:text-ink'
            }`}
          >
            {t.label}
            {tab === t.key && ready && orders.length > 0 && (
              <span className="ml-1.5 hidden rounded-full bg-brand-100 px-1.5 py-0.5 text-[11px] font-semibold text-brand-800 sm:inline">{orders.length}</span>
            )}
          </button>
        ))}
      </div>

      {tab === 'mine' && ready && orders.length > 0 && (
        <div className="mt-4 grid grid-cols-2 gap-3">
          <div className="card flex items-center gap-3 p-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-100 text-brand-800"><FiBox size={16} /></span>
            <div><p className="text-lg font-semibold leading-tight tabular-nums">{orders.length}</p><p className="text-xs text-ink-soft">To deliver</p></div>
          </div>
          <div className="card flex items-center gap-3 p-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-amber-100 text-amber-800"><FiDollarSign size={16} /></span>
            <div><p className="text-lg font-semibold leading-tight tabular-nums">Rs. {cash.toLocaleString()}</p><p className="text-xs text-ink-soft">Cash to collect</p></div>
          </div>
        </div>
      )}

      <div className="mt-5">
        {loadFailed && !ready ? (
          <EmptyState icon={<FiTruck size={28} />} title="Could not load orders" text="Check your connection and try again.">
            <button type="button" onClick={() => setReload((n) => n + 1)} className="btn-primary">Try again</button>
          </EmptyState>
        ) : !ready ? (
          <Loader />
        ) : orders.length === 0 ? (
          <EmptyState icon={<FiTruck size={28} />} title="Nothing here" text={EMPTY_TEXT[tab]} />
        ) : (
          <div className="grid gap-4 lg:grid-cols-2">
            {orders.map((order) => (
              <RiderOrderCard key={order._id} order={order} tab={tab} busy={busyId === order._id} onAction={onAction} />
            ))}
          </div>
        )}
      </div>

      {ready && <Pagination page={page} totalPages={data.pages} onChange={setPage} />}

      <ConfirmDialog
        open={!!confirm}
        title={confirm?.action === 'deliver' ? 'Delivered?' : 'Give this order back?'}
        message={confirm?.action === 'deliver'
          ? (confirm.order.collectAmount > 0
              ? `Confirm only after you collected Rs. ${Number(confirm.order.collectAmount).toLocaleString()} cash from the customer.`
              : 'Confirm that the customer received the order.')
          : 'It goes back to the available list (or to the admin) for another rider.'}
        confirmLabel={confirm?.action === 'deliver' ? 'Yes, delivered' : 'Give back'}
        cancelLabel="Cancel"
        onConfirm={() => { const c = confirm; setConfirm(null); run(c.order, c.action); }}
        onClose={() => setConfirm(null)}
      />

      <FailDialog
        open={!!failing}
        busy={!!busyId}
        onSubmit={(reason) => { const o = failing; setFailing(null); run(o, 'fail', { reason }); }}
        onClose={() => setFailing(null)}
      />
    </div>
  );
}

export default RiderHome;
