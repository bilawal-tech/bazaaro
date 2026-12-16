import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import {
  getMyOrders,
  cancelOrder,
  selectOrders,
  selectOrderLoading,
  selectTotalPages,
  selectCurrentPage,
} from '../../redux/slices/orderSlice';
import { OrdersSkeleton } from '../../components/common/Skeleton';
import EmptyState from '../../components/common/EmptyState';
import OrderStatusBadge from '../../components/common/OrderStatusBadge';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import Pagination from '../../components/common/Pagination';
import { FiPackage, FiClock, FiCheck, FiX } from 'react-icons/fi';
import { formatDate } from '../../utils/formatDate';
import { getImageUrl } from '../../utils/imageUrl';

function OrderHistoryPage() {
  const dispatch    = useDispatch();
  const orders      = useSelector(selectOrders);
  const loading     = useSelector(selectOrderLoading);
  const totalPages  = useSelector(selectTotalPages);
  const currentPage = useSelector(selectCurrentPage);

  const [page, setPage] = useState(1);
  // Checkout se aaye to "Order placed" ka success box dikhao (dismiss ho sakta hai)
  const location = useLocation();
  const placedId = location.state?.placed;
  const [dismissed, setDismissed] = useState(false);
  
  // Cancel confirm popup ki state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedOrderId, setSelectedOrderId] = useState(null);

  // ── Fetch Orders ───────────────────────────
  // Pehli load ke baad hi "No orders yet" dikhao, warna pehle frame par jhalak aati hai
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    dispatch(getMyOrders({ page, limit: 5 })).finally(() => setLoaded(true));
  }, [dispatch, page]);

  // ── Cancel popup kholo ─────────────────────
  const openCancelModal = (orderId) => {
    setSelectedOrderId(orderId);
    setIsModalOpen(true);
  };

  // ── Cancel confirm ─────────────────────────
  const confirmCancelOrder = () => {
    if (selectedOrderId) {
      dispatch(cancelOrder(selectedOrderId));
      setIsModalOpen(false);
      setSelectedOrderId(null);
    }
  };

  if (!loaded || loading) return <OrdersSkeleton />;

  if (!orders || orders.length === 0) {
    return (
      <EmptyState
        fullPage
        icon={<FiPackage size={28} />}
        title="No orders yet"
        text="When you place an order, it will show up here."
      >
        <Link to="/shop" className="btn-primary btn-lg">Start shopping</Link>
      </EmptyState>
    );
  }

  return (
    <div className="bg-surface">
      <div className="container-page max-w-4xl py-8 sm:py-12">

        <div className="mb-6">
          <h1 className="page-title">My orders</h1>
          <p className="mt-1 text-sm text-ink-soft">Track and manage your purchases</p>
        </div>

        {placedId && !dismissed && (
          <div role="status" className="relative mb-6 flex animate-fade-up items-start gap-4 rounded-2xl border border-brand-200 bg-brand-50 p-5">
            <span className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand-800 text-on-brand">
              <span className="absolute inset-0 animate-ring-out rounded-full bg-brand-300/50" aria-hidden="true" />
              <FiCheck size={22} className="relative" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-semibold text-ink">Order placed</p>
              <p className="mt-0.5 text-sm text-ink-soft">
                Thank you! Your order <span className="font-medium text-ink">#{String(placedId).slice(-8).toUpperCase()}</span> is being prepared. You can follow it below.
              </p>
            </div>
            <button type="button" onClick={() => setDismissed(true)} aria-label="Dismiss" className="rounded-md p-1 text-ink-faint hover:bg-paper hover:text-ink">
              <FiX size={18} />
            </button>
          </div>
        )}

        <div className="flex flex-col gap-5">
          {orders.map((order, i) => (
            <article key={order._id} style={{ animationDelay: `${i * 60}ms` }} className="card hover-lift reveal overflow-hidden">

              {/* Header */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-surface px-5 py-4">
                <dl className="flex flex-wrap gap-x-8 gap-y-2">
                  <div>
                    <dt className="text-xs text-ink-faint">Order</dt>
                    <dd className="text-sm font-semibold text-ink">#{order._id.slice(-8).toUpperCase()}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-ink-faint">Placed on</dt>
                    <dd className="text-sm text-ink">
                      {new Date(order.createdAt).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })}
                    </dd>
                  </div>
                  {order.updatedAt && order.updatedAt !== order.createdAt && (
                    <div>
                      <dt className="text-xs text-ink-faint">Last updated</dt>
                      <dd className="flex items-center gap-1 text-sm text-ink"><FiClock size={12} /> {formatDate(order.updatedAt)}</dd>
                    </div>
                  )}
                  <div>
                    <dt className="text-xs text-ink-faint">Total</dt>
                    <dd className="text-sm font-semibold text-ink">Rs. {order.totalPrice.toLocaleString()}</dd>
                  </div>
                </dl>
                <div className="flex items-center gap-2">
                  {['picked_up', 'out_for_delivery'].includes(order.delivery?.status) && (
                    <span className="badge bg-amber-100 text-amber-800">On the way</span>
                  )}
                  <OrderStatusBadge status={order.orderStatus} />
                </div>
              </div>

              {/* Items */}
              <ul className="divide-y divide-line px-5">
                {order.orderItems.map((item, index) => (
                  <li key={index} className="flex items-center gap-4 py-4">
                    <img
                      src={getImageUrl(item.image)}
                      alt={item.name}
                      className="h-14 w-14 shrink-0 rounded-lg border border-line bg-surface object-cover"
                      onError={(e) => { e.target.onerror = null; e.target.src = '/placeholder.png'; }}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-ink">{item.name}</p>
                      {(item.color || item.size) && (
                        <p className="mt-0.5 text-xs text-ink-soft">{[item.color, item.size].filter(Boolean).join(' · ')}</p>
                      )}
                      <p className="mt-0.5 text-xs text-ink-soft">
                        {item.quantity} × Rs. {item.price.toLocaleString()}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>

              {order.orderNote && (
                <p className="mx-5 mb-4 rounded-lg bg-surface px-3 py-2 text-xs text-ink-soft">
                  <span className="font-medium text-ink">Your note: </span>{order.orderNote}
                </p>
              )}

              {/* Actions */}
              <div className="flex flex-wrap items-center justify-end gap-2 border-t border-line px-5 py-3">
                <Link to={`/orders/${order._id}`} className="btn-secondary btn-sm">View details</Link>
                {order.orderStatus?.toLowerCase() === 'processing' && (
                  <button
                    type="button"
                    onClick={() => openCancelModal(order._id)}
                    className="btn-sm btn rounded-lg border border-red-200 text-red-600 hover:bg-red-50"
                  >
                    Cancel order
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>

        <Pagination page={currentPage} totalPages={totalPages} onChange={(p) => setPage(Math.max(1, Math.min(totalPages, p)))} />
      </div>

      <ConfirmDialog
        open={isModalOpen}
        title="Cancel this order?"
        message="This cannot be undone. The items will go back into stock."
        confirmLabel="Yes, cancel"
        cancelLabel="Keep order"
        danger
        onConfirm={confirmCancelOrder}
        onClose={() => setIsModalOpen(false)}
      />
    </div>
  );
}

export default OrderHistoryPage;
