import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import toast from 'react-hot-toast';
import {
  getAllOrders,
  updateOrderStatus,
  selectOrders,
  selectOrderLoading,
  selectTotalOrders,
  selectTotalPages,
} from '../../redux/slices/orderSlice';
import API from '../../services/api';
import Loader from '../../components/common/Loader';
import DeliveryCell from '../../components/admin/DeliveryCell';
import Pagination from '../../components/common/Pagination';
import { AdminPage, AdminHeader, Panel, DataTable, EmptyRow } from '../../components/admin/AdminUI';

const statusOptions = ['processing', 'shipped', 'delivered', 'cancelled'];
const label = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const PAGE_SIZE = 20;

function AdminOrders() {
  const dispatch = useDispatch();
  const orders   = useSelector(selectOrders) || [];
  const loading  = useSelector(selectOrderLoading);
  const total    = useSelector(selectTotalOrders) || 0;
  const pages    = useSelector(selectTotalPages) || 1;
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [riders, setRiders] = useState([]);   // chalu riders, assign ke dropdown ke liye

  useEffect(() => {
    const loadRiders = async () => {
      try {
        const { data } = await API.get('/riders?limit=100');
        setRiders((data.riders || []).filter((r) => r.isActive));
      } catch (error) {
        console.error(error);
        toast.error('Could not load riders');
      }
    };
    loadRiders();
  }, []);

  useEffect(() => {
    dispatch(getAllOrders({ page, limit: PAGE_SIZE, status: statusFilter }));
  }, [dispatch, statusFilter, page]);

  const changePage = (p) => {
    setPage(p);
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

  const handleStatusChange = async (orderId, newStatus) => {
    const result = await dispatch(updateOrderStatus({ id: orderId, status: newStatus }));
    // Error ka toast Toast.jsx dikha deta hai (server ki asli wajah ke saath)
    if (!updateOrderStatus.rejected.match(result)) toast.success('Status updated');
  };

  // Pehli baar hi poora Loader; page badalte waqt list wahin rehti hai (filter ka focus na toote)
  if (loading && orders.length === 0) return <Loader />;
  const from = total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const to   = Math.min(page * PAGE_SIZE, total);

  return (
    <AdminPage>
      <AdminHeader
        title="Orders"
        subtitle="Review orders, update their status and assign riders."
        actions={
          <select
            value={statusFilter}
            onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
            aria-label="Filter by status"
            className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-brand-700 focus:outline-none focus:ring-2 focus:ring-brand-700/20"
          >
            <option value="">All statuses</option>
            {statusOptions.map((s) => <option key={s} value={s}>{label(s)}</option>)}
          </select>
        }
      />

      <p className="mb-3 text-sm text-slate-500">
        {total > 0 ? `Showing ${from}-${to} of ${total.toLocaleString()} orders` : 'No orders'}
      </p>

      <div className={loading ? 'opacity-60 transition-opacity' : 'transition-opacity'}>
      <Panel flush>
        <DataTable
          minWidth={0}
          columns={[
            { label: 'Order', hideOnMobile: true }, { label: 'Customer' }, { label: 'Total' }, { label: 'Payment', hideOnMobile: true }, { label: 'Status' }, { label: 'Delivery' },
          ]}
        >
          {orders.length > 0 ? orders.map((order) => (
            <tr key={order._id} className="hover:bg-slate-50">
              <td className="hidden px-4 py-3 font-mono text-sm font-medium text-slate-900 sm:table-cell">#{order._id.slice(-8).toUpperCase()}</td>
              <td className="px-4 py-3">
                <p className="font-medium text-slate-900">{order.user?.name || 'Deleted user'}</p>
                <p className="hidden text-xs text-slate-500 sm:block">{order.user?.email || '—'}</p>
                <p className="font-mono text-xs text-slate-500 sm:hidden">#{order._id.slice(-8).toUpperCase()}</p>
              </td>
              <td className="px-4 py-3 whitespace-nowrap font-medium tabular-nums text-slate-900">Rs. {order.totalPrice?.toLocaleString()}</td>
              <td className="hidden px-4 py-3 text-slate-600 sm:table-cell">{order.PaymentMethod || 'COD'}</td>
              <td className="px-4 py-3">
                <select
                  value={order.orderStatus}
                  onChange={(e) => handleStatusChange(order._id, e.target.value)}
                  aria-label={`Status of order ${order._id.slice(-8)}`}
                  className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-700 focus:border-brand-700 focus:outline-none focus:ring-2 focus:ring-brand-700/20"
                >
                  {statusOptions.map((s) => <option key={s} value={s}>{label(s)}</option>)}
                </select>
              </td>
              <td className="px-4 py-3">
                <DeliveryCell order={order} riders={riders} />
              </td>
            </tr>
          )) : <EmptyRow cols={6} text="No orders match this filter." />}
        </DataTable>
      </Panel>
      </div>

      <Pagination page={page} totalPages={pages} onChange={changePage} />
    </AdminPage>
  );
}

export default AdminOrders;
