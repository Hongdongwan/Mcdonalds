import { useEffect, useMemo, useState } from 'react'
import './App.css'

const STATUS_LABELS = {
  CREATED: '접수됨',
  COOKING: '조리중',
  READY_FOR_PICKUP: '픽업 대기',
  ON_DELIVERY: '배달 중',
  DELIVERED: '배달 완료',
  PICKED_UP: '픽업 완료',
}

const STATUS_BADGE_CLASS = {
  CREATED: 'badge badge-secondary',
  COOKING: 'badge badge-info',
  READY_FOR_PICKUP: 'badge badge-warning',
  ON_DELIVERY: 'badge badge-primary',
  DELIVERED: 'badge badge-success',
  PICKED_UP: 'badge badge-success',
}

function formatPrice(value) {
  return value.toLocaleString('ko-KR') + '원'
}

function formatTime(iso) {
  const d = new Date(iso)
  return d.toLocaleTimeString('ko-KR', {
    hour: '2-digit',
    minute: '2-digit',
  })
}

function App() {
  const [orders, setOrders] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [selectedOrderId, setSelectedOrderId] = useState(null)
  const [statusFilter, setStatusFilter] = useState('all')
  const [search, setSearch] = useState('')
  const [timeFilter, setTimeFilter] = useState('all') // DB 전체 보기 기본값
  const [orderTypeTab, setOrderTypeTab] = useState('delivery') // 'delivery' | 'pickup'

  useEffect(() => {
    async function fetchOrders() {
      setLoading(true)
      setError(null)
      try {
        const res = await fetch('/api/orders')
        if (!res.ok) {
          throw new Error('주문 목록을 불러오지 못했습니다.')
        }
        const data = await res.json()
        const fetchedOrders = data.orders ?? []
        setOrders(fetchedOrders)
        if (fetchedOrders.length > 0) {
          setSelectedOrderId(fetchedOrders[0].id)
        }
      } catch (err) {
        console.error(err)
        setError(err.message ?? '알 수 없는 오류가 발생했습니다.')
      } finally {
        setLoading(false)
      }
    }

    fetchOrders()
  }, [])

  const selectedOrder = useMemo(
    () => orders.find((o) => o.id === selectedOrderId) ?? null,
    [orders, selectedOrderId],
  )

  // 채널 기준으로 간단히 배달/픽업을 나눕니다.
  // MongoDB에는 type: 'DELIVERY' | 'PICKUP' 이라고 가정합니다.
  const DELIVERY_TYPES = ['DELIVERY']
  const PICKUP_TYPES = ['PICKUP']

  const deliveryOrders = useMemo(
    () => orders.filter((o) => DELIVERY_TYPES.includes(o.type)),
    [orders],
  )
  const pickupOrders = useMemo(
    () => orders.filter((o) => PICKUP_TYPES.includes(o.type)),
    [orders],
  )

  const deliveryStats = useMemo(() => {
    const total = deliveryOrders.length
    const cooking = deliveryOrders.filter((o) => o.status === 'COOKING').length
    const deliveryPickupWaiting = deliveryOrders.filter(
      (o) => o.status === 'READY_FOR_PICKUP',
    ).length
    const delivering = deliveryOrders.filter(
      (o) => o.status === 'ON_DELIVERY',
    ).length
    const deliveryCompleted = deliveryOrders.filter(
      (o) => o.status === 'DELIVERED',
    ).length

    return {
      total,
      cooking,
      deliveryPickupWaiting,
      delivering,
      deliveryCompleted,
    }
  }, [deliveryOrders])

  const pickupStats = useMemo(() => {
    const total = pickupOrders.length
    const cooking = pickupOrders.filter((o) => o.status === 'COOKING').length
    const pickupWaiting = pickupOrders.filter(
      (o) => o.status === 'READY_FOR_PICKUP',
    ).length
    const pickupCompleted = pickupOrders.filter(
      (o) => o.status === 'PICKED_UP',
    ).length

    return {
      total,
      cooking,
      pickupWaiting,
      pickupCompleted,
    }
  }, [pickupOrders])

  const filteredOrders = useMemo(() => {
    return orders
      .filter((o) => {
        if (statusFilter !== 'all' && o.status !== statusFilter) return false
        if (search.trim()) {
          const keyword = search.trim().toLowerCase()
          const haystack = `${o.id} ${o.store} ${o.phone}`.toLowerCase()
          if (!haystack.includes(keyword)) return false
        }
        if (timeFilter === 'recent') {
          const created = new Date(o.createdAt).getTime()
          const now = Date.now()
          // 최근 30분
          if (now - created > 30 * 60 * 1000) return false
        }
        return true
      })
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
  }, [orders, statusFilter, search, timeFilter])

  const filteredDeliveryOrders = useMemo(
    () => filteredOrders.filter((o) => o.type === 'DELIVERY'),
    [filteredOrders],
  )

  const filteredPickupOrders = useMemo(
    () => filteredOrders.filter((o) => o.type === 'PICKUP'),
    [filteredOrders],
  )

  const handleStatusChange = async (orderId, nextStatus) => {
    try {
      const res = await fetch('/api/orders', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ id: orderId, status: nextStatus }),
      })

      if (!res.ok) {
        throw new Error('주문 상태를 변경하지 못했습니다.')
      }

      const data = await res.json()
      const updated = data.order

      setOrders((prev) =>
        prev.map((o) => (o.id === updated.id ? { ...o, ...updated } : o)),
      )
    } catch (err) {
      console.error(err)
      alert(err.message ?? '상태 변경 중 오류가 발생했습니다.')
    }
  }

  return (
    <div className="app-root">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-icon">M</div>
          <div className="brand-text">
            <span className="brand-title">McDonald&apos;s</span>
            <span className="brand-subtitle">Admin Mockup Page</span>
          </div>
        </div>

        <nav className="nav">
          <div className="nav-section-title">메뉴</div>
          <button className="nav-item nav-item-active"> McDonald&apos;s 주문 관리</button>
         
        </nav>

      </aside>

      <main className="main">
        <header className="main-header">
          <div>
            <h1>주문 관리</h1>
            <p className="main-subtitle">
              주문을 실시간으로 모니터링하고, 상태를 관리하세요.
            </p>
          </div>
          <div className="header-right">
            <span className="status-dot" /> 운영 중
          </div>
        </header>

        <section className="order-type-summary">
          <div className="order-type-toggle">
            <button
              type="button"
              className={
                orderTypeTab === 'delivery'
                  ? 'order-type-tab order-type-tab-active'
                  : 'order-type-tab'
              }
              onClick={() => setOrderTypeTab('delivery')}
            >
              배달 주문
            </button>
            <button
              type="button"
              className={
                orderTypeTab === 'pickup'
                  ? 'order-type-tab order-type-tab-active'
                  : 'order-type-tab'
              }
              onClick={() => setOrderTypeTab('pickup')}
            >
              픽업 주문
            </button>
          </div>

          {orderTypeTab === 'delivery' ? (
            <div className="summary-row">
              <div className="summary-card">
                <div className="summary-label">총 주문</div>
                <div className="summary-value">{deliveryStats.total}</div>
              </div>
              <div className="summary-card">
                <div className="summary-label">조리중</div>
                <div className="summary-value">{deliveryStats.cooking}</div>
              </div>
              <div className="summary-card">
                <div className="summary-label">배달픽업대기</div>
                <div className="summary-value">
                  {deliveryStats.deliveryPickupWaiting}
                </div>
              </div>
              <div className="summary-card">
                <div className="summary-label">배달중</div>
                <div className="summary-value">{deliveryStats.delivering}</div>
              </div>
              <div className="summary-card">
                <div className="summary-label">배달완료</div>
                <div className="summary-value">
                  {deliveryStats.deliveryCompleted}
                </div>
              </div>
            </div>
          ) : (
            <div className="summary-row">
              <div className="summary-card">
                <div className="summary-label">총 주문</div>
                <div className="summary-value">{pickupStats.total}</div>
              </div>
              <div className="summary-card">
                <div className="summary-label">조리중</div>
                <div className="summary-value">{pickupStats.cooking}</div>
              </div>
              <div className="summary-card">
                <div className="summary-label">픽업대기</div>
                <div className="summary-value">{pickupStats.pickupWaiting}</div>
              </div>
              <div className="summary-card">
                <div className="summary-label">픽업 완료</div>
                <div className="summary-value">
                  {pickupStats.pickupCompleted}
                </div>
              </div>
            </div>
          )}
        </section>

        <section className="content-row">
          <section className="orders-panel">
            <div className="panel-header">
              <h2>주문 목록</h2>
              <div className="filters">
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                >
                  <option value="all">전체 상태</option>
                  <option value="CREATED">접수됨</option>
                  <option value="COOKING">조리중</option>
                  <option value="READY_FOR_PICKUP">픽업 대기</option>
                  <option value="ON_DELIVERY">배달 중</option>
                  <option value="DELIVERED">배달 완료</option>
                  <option value="PICKED_UP">픽업 완료</option>
                </select>
                <select
                  value={timeFilter}
                  onChange={(e) => setTimeFilter(e.target.value)}
                >
                  <option value="recent">최근 30분</option>
                  <option value="all">전체 시간</option>
                </select>
                <input
                  type="text"
                  placeholder="주문번호 / 매장 / 전화번호 검색"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
            </div>

            <div className="table-wrapper">
              <h3 className="orders-subtitle">배달 주문</h3>
              <table className="order-table">
                <thead>
                  <tr>
                    <th>주문번호</th>
                    <th>매장</th>
                    <th>전화번호</th>
                    <th>주문 시간</th>
                    <th>예상 완료 시간</th>
                    <th>금액</th>
                    <th>상태</th>
                    <th>요청 사항</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredDeliveryOrders.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="empty-row">
                        조건에 맞는 배달 주문이 없습니다.
                      </td>
                    </tr>
                  ) : (
                    filteredDeliveryOrders.map((order) => (
                      <tr
                        key={order.id}
                        className={
                          order.id === selectedOrderId ? 'row-selected' : ''
                        }
                        onClick={() => setSelectedOrderId(order.id)}
                      >
                        <td>{order.id}</td>
                        <td>{order.store}</td>
                        <td>{order.phone}</td>
                        <td>{formatTime(order.createdAt)}</td>
                        <td>{order.eta ? formatTime(order.eta) : '-'}</td>
                        <td>{formatPrice(order.totalPrice)}</td>
                        <td>
                          <span
                            className={
                              STATUS_BADGE_CLASS[order.status] ??
                              'badge badge-default'
                            }
                          >
                            {STATUS_LABELS[order.status] ?? order.status}
                          </span>
                        </td>
                        <td>
                          {order.notes
                            ? order.notes.length > 20
                              ? `${order.notes.slice(0, 20)}…`
                              : order.notes
                            : '-'}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <div className="table-wrapper table-wrapper-spaced">
              <h3 className="orders-subtitle">픽업 주문</h3>
              <table className="order-table">
                <thead>
                  <tr>
                    <th>주문번호</th>
                    <th>매장</th>
                    <th>전화번호</th>
                    <th>주문 시간</th>
                    <th>예상 완료 시간</th>
                    <th>금액</th>
                    <th>상태</th>
                    <th>요청 사항</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredPickupOrders.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="empty-row">
                        조건에 맞는 픽업 주문이 없습니다.
                      </td>
                    </tr>
                  ) : (
                    filteredPickupOrders.map((order) => (
                      <tr
                        key={order.id}
                        className={
                          order.id === selectedOrderId ? 'row-selected' : ''
                        }
                        onClick={() => setSelectedOrderId(order.id)}
                      >
                        <td>{order.id}</td>
                        <td>{order.store}</td>
                        <td>{order.phone}</td>
                        <td>{formatTime(order.createdAt)}</td>
                        <td>{order.eta ? formatTime(order.eta) : '-'}</td>
                        <td>{formatPrice(order.totalPrice)}</td>
                        <td>
                          <span
                            className={
                              STATUS_BADGE_CLASS[order.status] ??
                              'badge badge-default'
                            }
                          >
                            {STATUS_LABELS[order.status] ?? order.status}
                          </span>
                        </td>
                        <td>
                          {order.notes
                            ? order.notes.length > 20
                              ? `${order.notes.slice(0, 20)}…`
                              : order.notes
                            : '-'}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>

          <section className="details-panel">
            <div className="panel-header">
              <h2>주문 상세</h2>
            </div>

            {!selectedOrder ? (
              <div className="empty-details">
                왼쪽에서 주문을 선택하면 상세 정보가 표시됩니다.
              </div>
            ) : (
              <div className="details-body">
                <div className="details-row">
                  <div>
                    <div className="details-label">주문번호</div>
                    <div className="details-value">
                      {selectedOrder.id}
                      <span
                        className={`order-type-pill order-type-pill-${selectedOrder.type?.toLowerCase()}`}
                      >
                        {selectedOrder.type === 'DELIVERY' ? '배달' : '픽업'}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="details-row">
                  <div>
                    <div className="details-label">주문 시간</div>
                    <div className="details-value">
                      {formatTime(selectedOrder.createdAt)}
                    </div>
                  </div>
                  <div>
                    <div className="details-label">예상 완료</div>
                    <div className="details-value">
                      {selectedOrder.eta
                        ? formatTime(selectedOrder.eta)
                        : '-'}
                    </div>
                  </div>
                </div>

                <div className="details-row">
                  <div>
                    <div className="details-label">총 금액</div>
                    <div className="details-value details-price">
                      {formatPrice(selectedOrder.totalPrice)}
                    </div>
                  </div>
                </div>

                <div className="details-section">
                  <div className="details-label">주문 내역</div>
                  <ul className="item-list">
                    {selectedOrder.items.map((item, idx) => (
                      <li key={idx}>
                        <span>{item.name}</span>
                        <span className="item-qty">x{item.qty}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="details-section">
                  <div className="details-label">요청 사항</div>
                  <div className="details-note">
                    {selectedOrder.notes || '요청 사항 없음'}
                  </div>
                </div>

                {selectedOrder.model && (
                  <div className="details-section">
                    <div className="details-label">사용 모델</div>
                    <div className="model-pill">{selectedOrder.model}</div>
                  </div>
                )}

                <div className="details-section">
                  <div className="details-label">상태 변경</div>
                  <div className="status-actions">
                    <button
                      className="btn btn-primary"
                      onClick={() =>
                        handleStatusChange(selectedOrder.id, 'COOKING')
                      }
                    >
                      조리중
                    </button>
                    <button
                      className="btn btn-warning"
                      onClick={() =>
                        handleStatusChange(selectedOrder.id, 'READY_FOR_PICKUP')
                      }
                    >
                      픽업 대기
                    </button>
                    {selectedOrder.type === 'DELIVERY' ? (
                      <>
                        <button
                          className="btn btn-info"
                          onClick={() =>
                            handleStatusChange(
                              selectedOrder.id,
                              'ON_DELIVERY',
                            )
                          }
                        >
                          배달 중
                        </button>
                        <button
                          className="btn btn-success"
                          onClick={() =>
                            handleStatusChange(selectedOrder.id, 'DELIVERED')
                          }
                        >
                          배달 완료
                        </button>
                      </>
                    ) : (
                      <button
                        className="btn btn-success"
                        onClick={() =>
                          handleStatusChange(selectedOrder.id, 'PICKED_UP')
                        }
                      >
                        픽업 완료
                      </button>
                    )}
                  </div>
                </div>

                <p className="details-hint">
                  실제 서비스 환경에서는 여기서 POS/주방 시스템과 연동해 상태를
                  동기화할 수 있습니다.
                </p>
              </div>
            )}
          </section>
        </section>
      </main>
    </div>
  )
}

export default App

