import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FiDollarSign, FiPackage, FiShoppingBag, FiUsers, FiChevronRight, FiRefreshCw, FiAlertTriangle } from 'react-icons/fi';
import API from '../../services/api';
import { AdminPage, AdminHeader, StatCard, Panel } from '../../components/admin/AdminUI';
import { AreaChart, Donut, BarList, Sparkline } from '../../components/admin/charts';
import { shortRs } from '../../utils/shortRs';
import { ErrorState } from '../../components/common/StateViews';

const rs = (n) => `Rs. ${Math.round(Number(n) || 0).toLocaleString()}`;

const STATUS_COLORS = {
  processing: '#d97706',
  shipped: '#2563eb',
  delivered: '#059669',
  cancelled: '#94a3b8',
};

const DELIVERY_LABELS = [
  ['unassigned', 'Waiting for rider'],
  ['assigned', 'Rider assigned'],
  ['picked_up', 'Picked up'],
  ['out_for_delivery', 'Out for delivery'],
  ['failed', 'Delivery failed'],
];

const QUICK_LINKS = [
  { label: 'Products', path: '/admin/products', icon: <FiShoppingBag size={16} />, desc: 'Add, edit or remove products' },
  { label: 'Orders', path: '/admin/orders', icon: <FiPackage size={16} />, desc: 'Update order status' },
  { label: 'Users', path: '/admin/users', icon: <FiUsers size={16} />, desc: 'View and manage accounts' },
];

function Skeleton() {
  return (
    <div className="animate-pulse space-y-4" aria-busy="true" aria-label="Loading dashboard">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => <div key={i} className="h-32 rounded-lg bg-slate-200/70" />)}
      </div>
      <div className="h-72 rounded-lg bg-slate-200/70" />
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="h-56 rounded-lg bg-slate-200/70" />
        <div className="h-56 rounded-lg bg-slate-200/70" />
      </div>
    </div>
  );
}

function AdminDashboard() {
  const [state, setState] = useState({ loading: true, error: '', data: null });
  const [metric, setMetric] = useState('revenue');
  const [recent, setRecent] = useState([]);

  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      API.get('/admin/stats'),
      API.get('/orders', { params: { limit: 5 } }).catch(() => null),
    ])
      .then(([{ data }, orders]) => {
        if (cancelled) return;
        setRecent(orders?.data?.orders || []);
        setState({ loading: false, error: '', data });
      })
      .catch((err) => {
        if (cancelled) return;
        setState({ loading: false, error: err.response?.data?.message || 'Could not load the dashboard.', data: null });
      });
    return () => { cancelled = true; };
  }, [reloadKey]);

  const load = () => {
    setState((s) => ({ ...s, loading: true, error: '' }));
    setReloadKey((k) => k + 1);
  };

  const { loading, error, data } = state;
  const updated = data?.generatedAt
    ? new Date(data.generatedAt).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
    : null;

  const refresh = (
    <>
      {updated && <span className="text-xs text-slate-500">Last updated {updated}</span>}
      <button
        type="button"
        onClick={load}
        disabled={loading}
        className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
      >
        <FiRefreshCw size={14} className={loading ? 'animate-spin' : ''} /> Refresh
      </button>
    </>
  );

  let body;
  if (loading && !data) {
    body = <Skeleton />;
  } else if (error && !data) {
    body = <ErrorState title="Could not load the dashboard" message={error} onRetry={load} />;
  } else if (data) {
    const daily = data.daily || [];
    const revSpark = daily.map((d) => d.revenue);
    const ordSpark = daily.map((d) => d.orders);
    const statusSegments = ['processing', 'shipped', 'delivered', 'cancelled'].map((k) => ({
      label: k[0].toUpperCase() + k.slice(1),
      value: data.status?.[k] || 0,
      color: STATUS_COLORS[k],
    }));
    const paymentItems = Object.entries(data.payment || {}).map(([label, value]) => ({ label, value }));
    const delivery = data.delivery || {};
    const lowStock = data.lowStock || [];

    body = (
      <>
        <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          <StatCard
            label="Revenue" icon={<FiDollarSign size={18} />}
            value={rs(data.totals.revenue)} delta={data.weekChange?.revenue} hint="vs previous 7 days"
            spark={<Sparkline values={revSpark} />}
          />
          <StatCard
            label="Orders" icon={<FiPackage size={18} />}
            value={data.totals.orders} delta={data.weekChange?.orders} hint="vs previous 7 days"
            spark={<Sparkline values={ordSpark} color="#d97706" />}
          />
          <StatCard label="Average order" icon={<FiShoppingBag size={18} />} value={rs(data.totals.averageOrder)} hint={`last ${data.days} days`} />
          <StatCard label="Customers" icon={<FiUsers size={18} />} value={data.totals.customers} hint={`${data.totals.products} products`} />
        </div>

        <div className="mb-6">
          <Panel
            title={`Last ${data.days} days`}
            action={
              <div className="inline-flex rounded-md border border-slate-200 p-0.5 text-sm" role="group" aria-label="Chart metric">
                {[['revenue', 'Revenue'], ['orders', 'Orders']].map(([k, l]) => (
                  <button
                    key={k} type="button" onClick={() => setMetric(k)} aria-pressed={metric === k}
                    className={`rounded px-3 py-1 transition ${metric === k ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'}`}
                  >{l}</button>
                ))}
              </div>
            }
          >
            <AreaChart
              data={daily}
              valueKey={metric}
              label={metric === 'revenue' ? 'Revenue per day' : 'Orders per day'}
              format={metric === 'revenue' ? rs : (v) => `${v} order${v === 1 ? '' : 's'}`}
              color={metric === 'revenue' ? undefined : '#d97706'}
            />
          </Panel>
        </div>

        <div className="mb-6 grid gap-4 lg:grid-cols-2">
          <Panel title="Orders by status"><Donut segments={statusSegments} centerLabel="Orders" /></Panel>
          <Panel title="Top products">
            <BarList
              items={(data.topProducts || []).map((p) => ({ label: p.name, value: p.revenue, sub: `${p.quantity} sold` }))}
              format={(v) => `Rs. ${shortRs(v)}`}
              empty="No sales yet."
            />
          </Panel>
          <Panel title="Top cities">
            <BarList
              items={(data.topCities || []).map((c) => ({ label: c.city || 'Unknown', value: c.orders }))}
              format={(v) => `${v} orders`}
              color="#d97706"
              empty="No orders yet."
            />
          </Panel>
          <Panel title="Payment methods">
            <BarList items={paymentItems} format={(v) => `${v} orders`} empty="No orders yet." />
          </Panel>
        </div>

        <div className="mb-6 grid gap-4 lg:grid-cols-2">
          <Panel title="Deliveries right now" action={<Link to="/admin/orders" className="text-sm font-medium text-brand-700 hover:text-brand-800">Open orders</Link>}>
            <ul className="space-y-2 text-sm">
              {DELIVERY_LABELS.map(([k, l]) => (
                <li key={k} className="flex items-center justify-between">
                  <span className="text-slate-600">{l}</span>
                  <span className={`tabular-nums font-medium ${k === 'failed' && delivery[k] > 0 ? 'text-rose-600' : 'text-slate-900'}`}>{delivery[k] || 0}</span>
                </li>
              ))}
            </ul>
          </Panel>
          <Panel title="Low stock" action={<span className="text-xs text-slate-500">5 or fewer left</span>} flush>
            {lowStock.length > 0 ? (
              <ul className="divide-y divide-slate-100">
                {lowStock.map((p) => (
                  <li key={p._id} className="flex items-center justify-between gap-3 px-5 py-2.5 text-sm">
                    <span className="flex min-w-0 items-center gap-2 text-slate-800"><FiAlertTriangle size={14} className="shrink-0 text-amber-600" /><span className="truncate">{p.name}</span></span>
                    <span className={`shrink-0 tabular-nums font-medium ${p.stock === 0 ? 'text-rose-600' : 'text-amber-700'}`}>{p.stock === 0 ? 'Out' : `${p.stock} left`}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="px-5 py-8 text-center text-sm text-slate-500">All products are well stocked.</p>
            )}
          </Panel>
        </div>

        <Panel
          title="Recent orders"
          flush
          action={<Link to="/admin/orders" className="text-sm font-medium text-brand-700 hover:text-brand-800">View all</Link>}
        >
          {recent.length > 0 ? (
            <ul className="divide-y divide-slate-100">
              {recent.slice(0, 5).map((o) => (
                <li key={o._id} className="flex items-center justify-between gap-4 px-5 py-3">
                  <div className="min-w-0">
                    <p className="font-mono text-sm font-medium text-slate-900">#{o._id.slice(-8).toUpperCase()}</p>
                    <p className="truncate text-xs text-slate-500">{o.user?.name || 'Deleted user'}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-medium tabular-nums text-slate-900">{rs(o.totalPrice)}</p>
                    <p className="text-xs capitalize text-slate-500">{o.orderStatus}</p>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-5 py-10 text-center text-sm text-slate-500">No orders yet.</p>
          )}
        </Panel>
      </>
    );
  }

  return (
    <AdminPage>
      <AdminHeader title="Dashboard" subtitle="How the store is doing." actions={refresh} />
      <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
        {QUICK_LINKS.map((l) => (
          <Link
            key={l.path} to={l.path}
            className="group flex items-center gap-3 rounded-lg border border-slate-200 bg-white p-4 transition hover:border-slate-300 hover:bg-slate-50"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-slate-100 text-slate-600">{l.icon}</span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-medium text-slate-900">{l.label}</span>
              <span className="block truncate text-xs text-slate-500">{l.desc}</span>
            </span>
            <FiChevronRight size={16} className="text-slate-400 transition group-hover:translate-x-0.5" />
          </Link>
        ))}
      </div>
      {body}
    </AdminPage>
  );
}

export default AdminDashboard;
