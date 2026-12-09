import React, { useEffect, useMemo, useState } from "react";
import { toast } from "react-toastify";
import SummaryApi from "../common";
import "../styles/OrderList.css";
import OrderDetailsModal from "../components/OrderDetailsModal";
import updateProductStock from "../helpers/updateProductStock";
import { trackMetaOrderCancellation } from "../helpers/metaPixel";

const ORDER_STATUS_OPTIONS = [
  "Pending",
  "Confirmed",
  "Shipped",
  "Delivered",
  "Canceled",
];

const ITEM_STATUS_OPTIONS = [
  "Normal",
  "Return",
  "RConfirmed",
  "ReturnComplete",
  "Reviewed",
  "Canceled",
];

const MEMBERSHIP_ROLE_OPTIONS = ["GENERAL", "SUBPENDING", "PREMIUM"];

const MEMBERSHIP_ROLE_LABELS = {
  GENERAL: "General Member",
  SUBPENDING: "Subscription Pending",
  PREMIUM: "Premium Member",
  ADMIN: "Admin",
  GUEST: "Guest",
};

const isCancelledStatus = (status = "") => {
  const normalizedStatus = String(status).trim().toLowerCase();
  return normalizedStatus === "cancelled" || normalizedStatus === "canceled";
};


const getOrderSource = (order) => {
  const code = String(order?.couponCode || "").trim().toUpperCase();
  return code === "WEB" ? "Website" : "App";
};

const getOrderPayableAmount = (order) =>
  order?.totals?.payable || order?.totalAmount || 0;

const getStatusOptions = (options, currentStatus) => {
  if (!currentStatus || options.includes(currentStatus)) {
    return options;
  }

  return [currentStatus, ...options];
};

const getOrderUser = (order) => {
  if (order?.user && typeof order.user === "object") {
    return order.user;
  }

  if (order?.userId && typeof order.userId === "object") {
    return order.userId;
  }

  return null;
};

const getOrderUserId = (order) => {
  const orderUser = getOrderUser(order);

  if (orderUser?._id) {
    return orderUser._id;
  }

  if (typeof order?.userId === "string") {
    return order.userId;
  }

  if (typeof order?.user === "string") {
    return order.user;
  }

  return null;
};

const getOrderHistoryUserId = ({ userId }) => {
  const id = userId?._id ?? userId;
  const value = id?.$oid ?? id;
  return typeof value === "string" ? value.trim() : "";
};

const getOrderHistoryPhone = (order) => {
  const phone = String(order.shippingDetails?.phone ?? "")
    .replace(/\D/g, "")
    .replace(/^(?:00)?88(?=01\d{9}$)/, "");

  return /^01\d{9}$/.test(phone) ? phone : "";
};

const getPreviousOrderCounts = (orders) => {
  const chronologicalOrders = orders
    .map((order) => ({
      order,
      userId: getOrderHistoryUserId(order),
      phone: getOrderHistoryPhone(order),
      isDelivered: String(order.status).trim() === "Delivered",
      createdAt: Date.parse(order.createdAt?.$date ?? order.createdAt),
    }))
    .filter(
      ({ userId, phone, createdAt }) =>
        (userId || phone) && Number.isFinite(createdAt),
    )
    .sort((a, b) => a.createdAt - b.createdAt);

  const countByUser = new Map();
  const countByPhone = new Map();
  const countByUserAndPhone = new Map();
  const countByOrder = new Map();
  let previousIndex = 0;

  for (const { order, userId, phone, createdAt } of chronologicalOrders) {
    while (chronologicalOrders[previousIndex].createdAt < createdAt) {
      const { userId: previousUserId, phone: previousPhone, isDelivered } =
        chronologicalOrders[previousIndex];
      previousIndex += 1;

      if (!isDelivered) continue;

      if (previousUserId) {
        countByUser.set(previousUserId, (countByUser.get(previousUserId) ?? 0) + 1);
      }
      if (previousPhone) {
        countByPhone.set(previousPhone, (countByPhone.get(previousPhone) ?? 0) + 1);
      }
      if (previousUserId && previousPhone) {
        const pair = `${previousUserId}:${previousPhone}`;
        countByUserAndPhone.set(pair, (countByUserAndPhone.get(pair) ?? 0) + 1);
      }
    }

    const userCount = countByUser.get(userId) ?? 0;
    const phoneCount = countByPhone.get(phone) ?? 0;
    const matchingBoth = countByUserAndPhone.get(`${userId}:${phone}`) ?? 0;

    countByOrder.set(order._id, userCount + phoneCount - matchingBoth);
  }

  return countByOrder;
};
const PreviousOrders = ({ count }) => (
  <div className="cell-sub">Previous orders: {count ?? "—"}</div>
);


const getMembershipBadge = (order) => {
  const orderUser = getOrderUser(order);
  const role = orderUser?.role || (getOrderUserId(order) ? "GENERAL" : "GUEST");

  return (
    <span
      className={`membership-badge membership-${String(role).toLowerCase()}`}
    >
      {MEMBERSHIP_ROLE_LABELS[role] || role}
    </span>
  );
};

const mergeUpdatedUserIntoOrder = (order, userId, updatedMembership) => {
  const currentUserId = getOrderUserId(order);

  if (String(currentUserId) !== String(userId)) {
    return order;
  }

  if (order?.user && typeof order.user === "object") {
    return {
      ...order,
      user: {
        ...order.user,
        ...updatedMembership,
      },
    };
  }

  if (order?.userId && typeof order.userId === "object") {
    return {
      ...order,
      userId: {
        ...order.userId,
        ...updatedMembership,
      },
    };
  }

  return {
    ...order,
    userId: {
      _id: userId,
      ...updatedMembership,
    },
  };
};

const fetchAdminUserById = async (userId, signal) => {
  const token = localStorage.getItem("authToken");

  const response = await fetch(SummaryApi.admin_get_user_by_id.url(userId), {
    method: SummaryApi.admin_get_user_by_id.method,
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    credentials: "include",
    signal,
  });

  const result = await response.json().catch(() => ({}));

  if (!response.ok || !result?.success) {
    throw new Error(result?.message || "Could not load user membership");
  }

  if (!result?.data?._id) {
    throw new Error("User details response is missing user data");
  }
  
  return result.data;
};

const getOrderCreatedAt = (order) =>
  Date.parse(order.createdAt?.$date ?? order.createdAt);

const orderTimeFormatter = new Intl.DateTimeFormat("en-BD", {
  timeZone: "Asia/Dhaka",
  dateStyle: "medium",
  timeStyle: "short",
  hour12: true,
});

const OrderTime = ({ order }) => {
  const createdAt = getOrderCreatedAt(order);
  if (!Number.isFinite(createdAt)) return "—";

  const date = new Date(createdAt);

  return (
    <time dateTime={date.toISOString()}>
      {orderTimeFormatter.format(date)}
    </time>
  );
};


const OrderList = () => {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [updatingOrderId, setUpdatingOrderId] = useState("");
  const [updatingItemKey, setUpdatingItemKey] = useState("");

  const [updatingMembershipUserId, setUpdatingMembershipUserId] = useState("");
  const [loadingMembershipUserId, setLoadingMembershipUserId] = useState("");
  const [userRefreshVersion, setUserRefreshVersion] = useState(0);

  // optional: search + filter
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const selectedOrderId = selectedOrder?._id || "";
  const selectedOrderUserId = getOrderUserId(selectedOrder);

  useEffect(() => {
    const fetchOrders = async () => {
      try {
        const res = await fetch(SummaryApi.get_all_orders.url, {
          credentials: "include",
        });
        const data = await res.json();

        if (data?.success) {
          setOrders(data.data || []);
        } else {
          setError(data?.message || "Failed to fetch orders");
        }
      } catch {
        console.log();

        setError("Something went wrong");
      } finally {
        setLoading(false);
      }
    };

    fetchOrders();
  }, []);

  useEffect(() => {
    if (!selectedOrderId || !selectedOrderUserId) {
      return undefined;
    }

    const controller = new AbortController();
    let shouldIgnore = false;

    const loadSelectedOrderUser = async () => {
      setLoadingMembershipUserId(String(selectedOrderUserId));

      try {
        const userDetails = await fetchAdminUserById(
          selectedOrderUserId,
          controller.signal,
        );

        if (shouldIgnore) {
          return;
        }

        setOrders((previousOrders) =>
          previousOrders.map((currentOrder) =>
            mergeUpdatedUserIntoOrder(
              currentOrder,
              selectedOrderUserId,
              userDetails,
            ),
          ),
        );

        setSelectedOrder((previousOrder) =>
          previousOrder
            ? mergeUpdatedUserIntoOrder(
                previousOrder,
                selectedOrderUserId,
                userDetails,
              )
            : previousOrder,
        );
      } catch (err) {
        if (err?.name === "AbortError" || shouldIgnore) {
          return;
        }

        console.error("User membership load error:", err);
        toast.error(err.message || "Could not load user membership");
      } finally {
        if (!shouldIgnore) {
          setLoadingMembershipUserId("");
        }
      }
    };

    loadSelectedOrderUser();

    return () => {
      shouldIgnore = true;
      controller.abort();
    };
  }, [selectedOrderId, selectedOrderUserId, userRefreshVersion]);

  const handleRewardReviewed = (orderId, status, rewardPoints) => {
    const updateReward = (order) =>
      order?._id === orderId
        ? {
            ...order,
            firstOrderReward: {
              ...order.firstOrderReward,
              rewardPoints,
              status,
            },
          }
        : order;

    setOrders((previousOrders) => previousOrders.map(updateReward));
    setSelectedOrder(updateReward);
    setUserRefreshVersion((version) => version + 1);
  };

  // update order status
  const handleStatusUpdate = async (orderId, newStatus) => {
    if (!orderId || !newStatus) return;

    const previousOrder = orders.find((order) => order._id === orderId);
    const previousStatus = previousOrder?.status;

    if (previousStatus === newStatus) return;

    setUpdatingOrderId(orderId);

    const t = localStorage.getItem("authToken");

    try {
      const response = await fetch(
        SummaryApi.admin_update_order_status.url(orderId),
        {
          method: SummaryApi.admin_update_order_status.method,
          headers: {
            "Content-Type": "application/json",
            ...(t ? { Authorization: `Bearer ${t}` } : {}),
          },
          body: JSON.stringify({ status: newStatus }),
          credentials: "include",
        },
      );

      const result = await response.json();

      if (!response.ok || !result?.success) {
        throw new Error(result?.message || "Order status update failed");
      }

      if (isCancelledStatus(newStatus) && !isCancelledStatus(previousStatus)) {
        trackMetaOrderCancellation(
          { ...previousOrder, ...(result?.data || {}) },
          "admin"
        );
        const cancelledOrderItems = previousOrder?.items || [];
        const stockUpdateResults = await Promise.all(
          cancelledOrderItems.map((item) =>
            updateProductStock(
              item.productId,
              item.image,
              item.size,
              Number(item.quantity) || 0,
              true,
            ),
          ),
        );

        const hasStockUpdateError = stockUpdateResults.some(
          (stockRes) => !stockRes?.success,
        );
        if (hasStockUpdateError) {
          setError("Order cancelled, but some product stock updates failed.");
        }
      }

      setOrders((prev) =>
        prev.map((order) =>
          order._id === orderId
            ? {
                ...order,
                status: result?.data?.status || newStatus,
              }
            : order,
        ),
      );

      setSelectedOrder((prev) =>
        prev && prev._id === orderId
          ? {
              ...prev,
              status: result?.data?.status || newStatus,
            }
          : prev,
      );

      if (!isCancelledStatus(newStatus) || isCancelledStatus(previousStatus)) {
        setError("");
      }
    } catch (err) {
      console.error(err);
      setError(err.message || "Could not update order status");
    } finally {
      setUpdatingOrderId("");
    }
  };

  const handleItemStatusUpdate = async (orderId, itemId, newItemStatus) => {
    if (!orderId || !itemId || !newItemStatus) return;

    const targetOrder = orders.find((order) => order._id === orderId);
    const targetItem = targetOrder?.items?.find((item) => item?._id === itemId);
    const previousItemStatus = targetItem?.itemStatus || "Pending";

    if (previousItemStatus === newItemStatus) return;

    const itemKey = `${orderId}:${itemId}`;
    setUpdatingItemKey(itemKey);
    const t = localStorage.getItem("authToken");

    try {
      const response = await fetch(
        SummaryApi.admin_update_order_status.url(orderId),
        {
          method: SummaryApi.admin_update_order_status.method,
          headers: {
            "Content-Type": "application/json",
            ...(t ? { Authorization: `Bearer ${t}` } : {}),
          },
          body: JSON.stringify({
            status: newItemStatus,
            itemId,
            isItemStatus: true,
          }),
          credentials: "include",
        },
      );

      const result = await response.json();
      if (!response.ok || !result?.success) {
        throw new Error(result?.message || "Item status update failed");
      }

      if (isCancelledStatus(newItemStatus) && !isCancelledStatus(previousItemStatus)) {
        const stockRes = await updateProductStock(
          targetItem?.productId,
          targetItem?.image,
          targetItem?.size,
          Number(targetItem?.quantity) || 0,
          true,
        );
        if (!stockRes?.success) {
          setError("Item cancelled, but stock update failed.");
        }
      }

      setOrders((prev) =>
        prev.map((order) => {
          if (order._id !== orderId) return order;
          return {
            ...order,
            items: (order.items || []).map((item) =>
              item?._id === itemId
                ? { ...item, itemStatus: result?.data?.items?.find((it) => it?._id === itemId)?.itemStatus || newItemStatus }
                : item,
            ),
          };
        }),
      );

      setSelectedOrder((prev) => {
        if (!prev || prev._id !== orderId) return prev;
        return {
          ...prev,
          items: (prev.items || []).map((item) =>
            item?._id === itemId ? { ...item, itemStatus: newItemStatus } : item,
          ),
        };
      });
      if (!isCancelledStatus(newItemStatus) || isCancelledStatus(previousItemStatus)) {
        setError("");
      }
    } catch (err) {
      console.error(err);
      setError(err.message || "Could not update item status");
    } finally {
      setUpdatingItemKey("");
    }
  };


   const handleMembershipUpdate = async (order, requestedRole) => {
    const userId = getOrderUserId(order);
    let orderUser = getOrderUser(order);
    let currentRole = orderUser?.role || "GENERAL";

    if (!userId) {
      const message =
        "This is a guest order or registered user information is unavailable.";
      setError(message);
      toast.error(message);
      return;
    }

    if (!MEMBERSHIP_ROLE_OPTIONS.includes(requestedRole)) {
      const message = "Invalid membership role.";
      setError(message);
      toast.error(message);
      return;
    }

    if (updatingMembershipUserId) {
      return;
    }

    const token = localStorage.getItem("authToken");

    setUpdatingMembershipUserId(String(userId));
    setError("");

    try {
      orderUser = await fetchAdminUserById(userId);
      currentRole = orderUser?.role || "GENERAL";

      setOrders((previousOrders) =>
        previousOrders.map((currentOrder) =>
          mergeUpdatedUserIntoOrder(currentOrder, userId, orderUser),
        ),
      );

      setSelectedOrder((previousOrder) =>
        previousOrder
          ? mergeUpdatedUserIntoOrder(previousOrder, userId, orderUser)
          : previousOrder,
      );

      if (currentRole === "ADMIN") {
        throw new Error("Admin membership role cannot be changed.");
      }

      if (currentRole === requestedRole) {
        return;
      }

      const response = await fetch(
        SummaryApi.admin_update_user_membership.url(userId),
        {
          method: SummaryApi.admin_update_user_membership.method,
          headers: {
            "Content-Type": "application/json",
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          credentials: "include",
          body: JSON.stringify({ role: requestedRole }),
        },
      );

      const result = await response.json().catch(() => ({}));

      if (!response.ok || !result?.success) {
        throw new Error(result?.message || "Membership update failed");
      }

      const updatedMembership = result?.data;

      if (!updatedMembership?._id) {
        throw new Error("Membership update response is missing user data");
      }

      setOrders((previousOrders) =>
        previousOrders.map((currentOrder) =>
          mergeUpdatedUserIntoOrder(currentOrder, userId, updatedMembership),
        ),
      );

      setSelectedOrder((previousOrder) =>
        previousOrder
          ? mergeUpdatedUserIntoOrder(previousOrder, userId, updatedMembership)
          : previousOrder,
      );

      toast.success(result?.message || "User membership updated successfully");
    } catch (membershipError) {
      console.error("Membership update error:", membershipError);

      const message =
        membershipError.message || "Could not update user membership";
      setError(message);
      toast.error(message);
    } finally {
      setUpdatingMembershipUserId("");
    }
  };

const previousOrderCounts = useMemo(
  () => getPreviousOrderCounts(orders),
  [orders],
);


  const filteredOrders = useMemo(() => {
    const q = query.trim().toLowerCase();

    return (orders || []).filter((o) => {
      const name = (o?.shippingDetails?.name || "").toLowerCase();
      const phone = (o?.shippingDetails?.phone || "").toLowerCase();
      const district = (o?.shippingDetails?.district || "").toLowerCase();
      const status = (o?.status || "").toLowerCase();
      const source = getOrderSource(o).toLowerCase();
      const couponCode = (o?.couponCode || "").toLowerCase();
      const deliveryType = (o?.deliveryType || "").toLowerCase();
      const paymentMethod = (o?.paymentMethod || "").toLowerCase();

      const matchQuery =
        !q ||
        name.includes(q) ||
        phone.includes(q) ||
        district.includes(q) ||
        source.includes(q) ||
        couponCode.includes(q) ||
        deliveryType.includes(q) ||
        paymentMethod.includes(q) ||
        (o?._id || "").toLowerCase().includes(q);

      const matchStatus =
        statusFilter === "all" || status === statusFilter.toLowerCase();

      return matchQuery && matchStatus;
    });
  }, [orders, query, statusFilter]);

const orderPriceFormatter = new Intl.NumberFormat("en-BD", {
  maximumFractionDigits: 2,
});

const renderItems = (orderId, items = []) => {
  return items.map((item, idx) => {
    const quantity = Number(item.quantity);
    const savedPrice = String(item.price ?? "").trim();
    const itemTotal = savedPrice ? Number(savedPrice) : NaN;
    const hasPrice = Number.isFinite(itemTotal);
    const unitPrice = quantity > 0 ? itemTotal / quantity : itemTotal;

    return (
      <li key={item?._id || idx} className="od-item">
        <img className="od-img" src={item.image} alt="product" />

        <div className="od-info">
          <p className="od-title">{item.productName}</p>

          <p className="od-meta">
            <span>Qty: {item.quantity}</span>
            <span>
              Unit Price: {hasPrice ? `৳${orderPriceFormatter.format(unitPrice)}` : "—"}
            </span>
            {hasPrice && quantity > 1 && (
              <span>Item Total: ৳{orderPriceFormatter.format(itemTotal)}</span>
            )}
            <span>Size: {item.size || "-"}</span>
            <span>Color: {item.color || "-"}</span>
          </p>

          <p className="od-id">Product ID: {item.productId}</p>

          <div className="item-status-control">
            <small className="item-status-label">Item Status</small>
            <select
              className="order-filter"
              value={item?.itemStatus || "Normal"}
              onChange={(e) =>
                handleItemStatusUpdate(orderId, item?._id, e.target.value)
              }
              disabled={updatingItemKey === `${orderId}:${item?._id}`}
            >
              {getStatusOptions(ITEM_STATUS_OPTIONS, item?.itemStatus).map(
                (status) => (
                  <option key={status} value={status}>
                    {status}
                  </option>
                ),
              )}
            </select>
          </div>
        </div>
      </li>
    );
  });
};

  const getStatusBadgeClass = (status = "") => {
    const s = String(status).toLowerCase();
    if (s.includes("pending")) return "badge badge-pending";
    if (
      s.includes("processing") ||
      s.includes("shipping") ||
      s.includes("shipped")
    )
      return "badge badge-shipping";
    if (s.includes("delivered")) return "badge badge-delivered";
    if (s.includes("cancel")) return "badge badge-cancelled";
    return "badge";
  };

  return (
    <div className="order-list-container">
      <div className="order-header">
        <h2>Order List</h2>

        <div className="order-tools">
          <div className="search-wrap">
            <input
              className="order-search"
              type="text"
              placeholder="Search by name / phone / district / order id"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>

          <select
            className="order-filter"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="all">All Status</option>
            <option value="pending">Pending</option>
            <option value="processing">Confirmed</option>
            <option value="shipped">Shipped</option>
            <option value="delivered">Delivered</option>
            <option value="cancelled">Canceled</option>
          </select>
        </div>
      </div>

      {loading && <p className="muted">Loading orders...</p>}
      {error && <p className="error-text">{error}</p>}

      {!loading && !error && filteredOrders.length === 0 && (
        <div className="empty-box">
          <p>No orders found.</p>
        </div>
      )}

      {!loading && !error && filteredOrders.length > 0 && (
        <>
          {/* ✅ Desktop Table */}
          <div className="table-responsive desktop-only">
            <table className="order-table">
              <thead>
                <tr>
                  <th>No</th>
                  <th>Customer</th>
                  <th>District</th>
                  <th>Status</th>
                  <th>Member</th>
                  <th>Source</th>
                  <th>Payment</th>
                  <th>৳ Amount</th>
                  <th>Items</th>
                  <th>Details</th>
                </tr>
              </thead>

              <tbody>
                {filteredOrders.map((order, i) => (
                  <tr key={order._id}>
                    <td>{i + 1}</td>
                    <td>
                      <div className="cell-main">
                        <div className="cell-title">
                          {order.shippingDetails?.name || "N/A"}
                        </div>
                        <div className="cell-sub">
                          {order.shippingDetails?.phone || ""}
                        </div>
                      </div>
                    </td>
                    <td>{order.shippingDetails?.district || "-"}</td>
                    <td>
                      {/* <span className={getStatusBadgeClass(order.status)}>
                        {order.status || "-"}
                      </span> */}
                      <select
                        className="order-filter"
                        value={order.status || "Pending"}
                        onChange={(e) =>
                          handleStatusUpdate(order._id, e.target.value)
                        }
                        disabled={updatingOrderId === order._id}
                      >
                         {getStatusOptions(ORDER_STATUS_OPTIONS, order.status).map((status) => (
                          <option key={status} value={status}>
                            {status}
                          </option>
                        ))}
                      </select>
                    </td>
                     <td>{getMembershipBadge(order)}</td>
                      <td>
                      <span className={`source-badge source-${getOrderSource(order).toLowerCase()}`}>
                        {getOrderSource(order)}
                      </span>
                    </td>
                    <td>{order.paymentMethod || "-"}</td>
                    <td>৳{getOrderPayableAmount(order)}</td>
                    <td>{order.items?.length || 0}</td>
                    <td>
                      <button
                        className="view-button"
                        onClick={() => setSelectedOrder(order)}
                      >
                        View
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* ✅ Mobile Cards */}
          <div className="mobile-only order-cards">
            {filteredOrders.map((order) => (
              <div key={order._id} className="order-card">
                <div className="order-card-top">
                  <div>
                    <p className="order-card-name">
                      {order.shippingDetails?.name || "N/A"}
                    </p>
                    <p className="order-card-sub">
                      {order.shippingDetails?.phone || ""} •{" "}
                      {order.shippingDetails?.district || "-"}
                    </p>
                  </div>

                  {/* <span className={getStatusBadgeClass(order.status)}>
                    {order.status || "-"}
                  </span> */}
                  <select
                    className="order-filter"
                    value={order.status || "Pending"}
                    onChange={(e) =>
                      handleStatusUpdate(order._id, e.target.value)
                    }
                    disabled={updatingOrderId === order._id}
                  >
                     {getStatusOptions(ORDER_STATUS_OPTIONS, order.status).map((status) => (
                      <option key={status} value={status}>
                        {status}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="order-card-mid">
                  <div className="kpi">
                    <p className="kpi-label">Amount</p>
                    <p className="kpi-value">৳{getOrderPayableAmount(order)}</p>
                  </div>
                  <div className="kpi">
                    <p className="kpi-label">Items</p>
                    <p className="kpi-value">{order.items?.length || 0}</p>
                  </div>
                   <div className="kpi">
                    <p className="kpi-label">Source</p>
                    <p className="kpi-value">{getOrderSource(order)}</p>
                  </div>
                  <div className="kpi">
                      <p className="kpi-label">Order ID</p>
                      <p className="kpi-value kpi-id">
                        {String(order._id).slice(-8)}
                      </p>
                    <PreviousOrders count={previousOrderCounts.get(order._id)} />
                    </div>
                    <div className="kpi">
                    <p className="kpi-label">Member</p>
                    <div className="kpi-value">{getMembershipBadge(order)}</div>
                  </div>
                  <div className="kpi">
                  <p className="kpi-label">Order time (BD)</p>
                  <p className="kpi-value">
                    <OrderTime order={order} />
                  </p>
                </div>
                </div>

                <button
                  className="view-button view-full"
                  onClick={() => setSelectedOrder(order)}
                >
                  View Details
                </button>
              </div>
            ))}
          </div>
        </>
      )}

      <OrderDetailsModal
        show={!!selectedOrder}
        onClose={() => setSelectedOrder(null)}
        selectedOrder={selectedOrder}
        renderItems={renderItems}
        getStatusBadgeClass={getStatusBadgeClass}
        getOrderUser={getOrderUser}
        getOrderUserId={getOrderUserId}
        onMembershipUpdate={handleMembershipUpdate}
        updatingMembershipUserId={updatingMembershipUserId}
        loadingMembershipUserId={loadingMembershipUserId}
        onRewardReviewed={handleRewardReviewed}
        membershipRoleLabels={MEMBERSHIP_ROLE_LABELS}
      >
        {/* {selectedOrder && (
          <div className="od-details">
            <div className="order-details-head">
              <h3>Order Details</h3>
              <span className={getStatusBadgeClass(selectedOrder.status)}>
                {selectedOrder.status || "-"}
              </span>
            </div>

            <div className="order-details-grid">
              <div className="od-box">
                <p className="od-label">Customer</p>
                <p className="od-value">
                  {selectedOrder.shippingDetails?.name}
                </p>
              </div>

              <div className="od-box">
                <p className="od-label">Phone</p>
                <p className="od-value">
                  {selectedOrder.shippingDetails?.phone}
                </p>
              </div>

              <div className="od-box od-full">
                <p className="od-label">Address</p>
                <p className="od-value">
                  {selectedOrder.shippingDetails?.address},{" "}
                  {selectedOrder.shippingDetails?.district}
                </p>
              </div>

              <div className="od-box">
                <p className="od-label">Total Amount</p>
                <p className="od-value">৳{selectedOrder.totalAmount}</p>
              </div>

              <div className="od-box">
                <p className="od-label">Items</p>
                <p className="od-value">{selectedOrder.items?.length || 0}</p>
              </div>
            </div>

            <h4 className="od-section-title">Products</h4>
            <ul className="od-list">{renderItems(selectedOrder.items)}</ul>
          </div>
        )} */}
      </OrderDetailsModal>
    </div>
  );
};

export default OrderList;
