import { Fragment, useCallback, useEffect, useState } from 'react';
import { expireStaleOrders, fetchOrders } from '../../lib/api';
import { formatDateTime, formatINR } from '../../lib/format';
import './Orders.css';

const STATUS_BADGE_MAP = {
  pending: 'badge-warning',
  paid: 'badge-success',
  failed: 'badge-danger',
  cancelled: 'badge-muted',
  expired: 'badge-warning',
  refunded: 'badge-info',
};

const STOCK_STATE_BADGE_MAP = {
  reserved: 'badge-warning',
  deducted: 'badge-success',
  released: 'badge-muted',
};

const Orders = () => {
  const [orders, setOrders] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [expiring, setExpiring] = useState(false);
  const [expandedId, setExpandedId] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadOrders = useCallback(async (targetPage = 1, status = '') => {
    setLoading(true);
    setError('');
    try {
      const res = await fetchOrders({
        page: targetPage,
        limit: 15,
        status,
      });
      setOrders(Array.isArray(res?.orders) ? res.orders : []);
      setPage(res?.page ?? targetPage);
      setTotalPages(Math.max(res?.totalPages ?? 1, 1));
      setTotal(res?.total ?? 0);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load orders.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadOrders(page, statusFilter);
  }, [page, statusFilter, loadOrders]);

  const handleExpireStale = async () => {
    const ok = window.confirm(
      'Expire all overdue pending orders and release their reserved stock?',
    );
    if (!ok) return;

    setExpiring(true);
    setError('');
    setNotice('');
    try {
      const res = await expireStaleOrders();
      setNotice(
        `Expired ${res?.expiredCount ?? 0} stale pending order(s) and released reserved stock.`,
      );
      await loadOrders(1, statusFilter);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to expire stale orders.',
      );
    } finally {
      setExpiring(false);
    }
  };

  return (
    <div className="orders-panel">
      <div className="orders-header">
        <h1>Orders ({total})</h1>

        <div className="orders-toolbar">
          <select
            aria-label="Filter orders by status"
            value={statusFilter}
            onChange={(e) => {
              setPage(1);
              setStatusFilter(e.target.value);
            }}
          >
            <option value="">All Statuses</option>
            <option value="pending">Pending</option>
            <option value="paid">Paid</option>
            <option value="failed">Failed</option>
            <option value="cancelled">Cancelled</option>
            <option value="expired">Expired</option>
            <option value="refunded">Refunded</option>
          </select>

          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => void loadOrders(page, statusFilter)}
          >
            Refresh
          </button>

          <button
            type="button"
            className="btn btn-primary"
            disabled={expiring}
            onClick={() => void handleExpireStale()}
          >
            {expiring ? 'Expiring…' : 'Expire Stale Orders'}
          </button>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {notice && <div className="alert alert-success">{notice}</div>}

      {loading ? (
        <div className="page-loading">Loading orders…</div>
      ) : orders.length === 0 ? (
        <div className="page-loading">No orders match this filter.</div>
      ) : (
        <>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Order #</th>
                  <th>Status</th>
                  <th>Stock</th>
                  <th>Customer</th>
                  <th>Total</th>
                  <th>Created</th>
                  <th>Items</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((order) => {
                  const isExpanded = expandedId === order._id;
                  return (
                    <Fragment key={order._id}>
                      <tr>
                        <td className="order-number">{order.orderNumber}</td>
                        <td>
                          <span
                            className={`badge ${STATUS_BADGE_MAP[order.status] ?? 'badge-muted'}`}
                          >
                            {order.status}
                          </span>
                        </td>
                        <td>
                          <span
                            className={`badge ${STOCK_STATE_BADGE_MAP[order.stockState] ?? 'badge-muted'}`}
                          >
                            {order.stockState}
                          </span>
                        </td>
                        <td>
                          {order.shippingAddress?.fullName || '—'}
                          <span className="product-id-sub">
                            {order.shippingAddress?.city || ''}
                            {order.shippingAddress?.phone
                              ? ` · ${order.shippingAddress.phone}`
                              : ''}
                          </span>
                        </td>
                        <td>
                          <strong>{formatINR(order.totalAmount)}</strong>
                        </td>
                        <td>{formatDateTime(order.createdAt)}</td>
                        <td>
                          <button
                            type="button"
                            className="btn btn-secondary"
                            onClick={() =>
                              setExpandedId(isExpanded ? null : order._id)
                            }
                          >
                            {isExpanded
                              ? 'Hide'
                              : `View (${order.items?.length ?? 0})`}
                          </button>
                        </td>
                      </tr>

                      {isExpanded && (
                        <tr className="order-expanded-row">
                          <td colSpan={7}>
                            <div className="order-items-list">
                              {(order.items ?? []).map((item, idx) => (
                                <div
                                  key={`${order._id}-${item.productId}-${idx}`}
                                  className="order-item-line"
                                >
                                  <span>
                                    <strong>#{item.productId}</strong>{' '}
                                    {item.name} ({item.category})
                                    {item.size ? ` · Size: ${item.size}` : ''}
                                    {item.sku ? ` [${item.sku}]` : ''} —{' '}
                                    {formatINR(item.unitPrice)} × {item.quantity}
                                  </span>
                                  <strong>{formatINR(item.lineTotal)}</strong>
                                </div>
                              ))}
                              {order.failureReason && (
                                <div className="product-id-sub">
                                  Note: {order.failureReason}
                                </div>
                              )}
                            </div>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="orders-pagination">
            <button
              type="button"
              className="btn btn-secondary"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              Previous
            </button>
            <span>
              Page {page} of {totalPages}
            </span>
            <button
              type="button"
              className="btn btn-secondary"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            >
              Next
            </button>
          </div>
        </>
      )}
    </div>
  );
};

export default Orders;
