import React, { useState, useEffect, useCallback } from 'react'
import { getRealtimeData, getLatestData, getDevices } from '../api.js'

export default function RealtimeData({ selectedDevice, onSelectDevice }) {
  const [data, setData] = useState([])
  const [latestData, setLatestData] = useState([])
  const [devices, setDevices] = useState([])
  const [loading, setLoading] = useState(true)
  const [autoRefresh, setAutoRefresh] = useState(true)
  const [filterDevice, setFilterDevice] = useState(selectedDevice?.device_id || '')

  const fetchData = useCallback(async () => {
    try {
      setLoading(true)
      const [realtimeRes, latestRes, devicesRes] = await Promise.all([
        getRealtimeData({ device_id: filterDevice || undefined, limit: 50 }),
        getLatestData(),
        getDevices()
      ])
      if (realtimeRes.data.success) setData(realtimeRes.data.data)
      if (latestRes.data.success) setLatestData(latestRes.data.data)
      if (devicesRes.data.success) setDevices(devicesRes.data.data)
    } catch (err) {
      console.error('获取数据失败:', err)
    } finally {
      setLoading(false)
    }
  }, [filterDevice])

  useEffect(() => {
    fetchData()
  }, [fetchData])

  useEffect(() => {
    if (!autoRefresh) return
    const interval = setInterval(fetchData, 3000)
    return () => clearInterval(interval)
  }, [autoRefresh, fetchData])

  const getStatusColor = (status) => {
    switch (status) {
      case 'normal': return { bg: '#d4edda', text: '#155724', label: '正常' }
      case 'warning': return { bg: '#fff3cd', text: '#856404', label: '警告' }
      case 'danger': return { bg: '#f8d7da', text: '#721c24', label: '危险' }
      default: return { bg: '#e2e3e5', text: '#383d41', label: status }
    }
  }

  return (
    <div>
      <div style={styles.header}>
        <h2 style={styles.title}>📊 实时振动数据</h2>
        <div style={styles.headerActions}>
          <select
            value={filterDevice}
            onChange={(e) => setFilterDevice(e.target.value)}
            style={styles.select}
          >
            <option value="">全部设备</option>
            {devices.map(d => (
              <option key={d.device_id} value={d.device_id}>{d.name}</option>
            ))}
          </select>
          <label style={styles.checkboxLabel}>
            <input
              type="checkbox"
              checked={autoRefresh}
              onChange={(e) => setAutoRefresh(e.target.checked)}
            />
            自动刷新 (3s)
          </label>
          <button onClick={fetchData} style={styles.refreshBtn}>🔄 刷新</button>
        </div>
      </div>

      {latestData.length > 0 && (
        <div style={styles.cardsContainer}>
          {latestData.map(item => {
            const status = getStatusColor(item.status)
            return (
              <div
                key={item.device_id}
                style={{
                  ...styles.card,
                  borderLeftColor: item.status === 'danger' ? '#ff4d4f' : item.status === 'warning' ? '#faad14' : '#52c41a'
                }}
                onClick={() => {
                  const dev = devices.find(d => d.device_id === item.device_id)
                  onSelectDevice && onSelectDevice(dev)
                }}
              >
                <div style={styles.cardHeader}>
                  <span style={styles.cardTitle}>{item.device_name || item.device_id}</span>
                  <span style={{
                    ...styles.statusBadge,
                    background: status.bg,
                    color: status.text
                  }}>{status.label}</span>
                </div>
                <div style={styles.cardContent}>
                  <div style={styles.cardItem}>
                    <span style={styles.cardLabel}>频率</span>
                    <span style={styles.cardValue}>{item.frequency.toFixed(2)} Hz</span>
                  </div>
                  <div style={styles.cardItem}>
                    <span style={styles.cardLabel}>X振幅</span>
                    <span style={styles.cardValue}>{item.amplitude_x.toFixed(4)}</span>
                  </div>
                  <div style={styles.cardItem}>
                    <span style={styles.cardLabel}>Y振幅</span>
                    <span style={styles.cardValue}>{item.amplitude_y.toFixed(4)}</span>
                  </div>
                  <div style={styles.cardItem}>
                    <span style={styles.cardLabel}>Z振幅</span>
                    <span style={styles.cardValue}>{item.amplitude_z.toFixed(4)}</span>
                  </div>
                </div>
                <div style={styles.cardFooter}>
                  {item.timestamp ? new Date(item.timestamp).toLocaleTimeString('zh-CN') : '-'}
                </div>
              </div>
            )
          })}
        </div>
      )}

      <div style={styles.tableContainer}>
        <div style={styles.tableHeader}>
          <h3 style={styles.tableTitle}>数据明细</h3>
        </div>
        {loading ? (
          <div style={styles.loading}>加载中...</div>
        ) : data.length === 0 ? (
          <div style={styles.empty}>
            <div style={styles.emptyIcon}>📭</div>
            <p>暂无振动数据</p>
            <p style={styles.emptyHint}>请先注册设备并上报振动数据</p>
          </div>
        ) : (
          <div style={styles.tableScroll}>
            <table style={styles.table}>
              <thead>
                <tr style={styles.thead}>
                  <th style={styles.th}>时间</th>
                  <th style={styles.th}>设备</th>
                  <th style={styles.th}>频率(Hz)</th>
                  <th style={styles.th}>X振幅</th>
                  <th style={styles.th}>Y振幅</th>
                  <th style={styles.th}>Z振幅</th>
                  <th style={styles.th}>X速度</th>
                  <th style={styles.th}>Y速度</th>
                  <th style={styles.th}>Z速度</th>
                  <th style={styles.th}>温度</th>
                  <th style={styles.th}>状态</th>
                </tr>
              </thead>
              <tbody>
                {data.map(item => {
                  const status = getStatusColor(item.status)
                  return (
                    <tr key={item.id} style={styles.trow}>
                      <td style={styles.td}>{new Date(item.timestamp).toLocaleString('zh-CN')}</td>
                      <td style={styles.td}>{item.device_name || item.device_id}</td>
                      <td style={styles.td}>{item.frequency.toFixed(2)}</td>
                      <td style={styles.td}>{item.amplitude_x.toFixed(4)}</td>
                      <td style={styles.td}>{item.amplitude_y.toFixed(4)}</td>
                      <td style={styles.td}>{item.amplitude_z.toFixed(4)}</td>
                      <td style={styles.td}>{item.velocity_x.toFixed(4)}</td>
                      <td style={styles.td}>{item.velocity_y.toFixed(4)}</td>
                      <td style={styles.td}>{item.velocity_z.toFixed(4)}</td>
                      <td style={styles.td}>{item.temperature !== null ? item.temperature.toFixed(1) + '°C' : '-'}</td>
                      <td style={styles.td}>
                        <span style={{
                          ...styles.statusInline,
                          background: status.bg,
                          color: status.text
                        }}>{status.label}</span>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}

const styles = {
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '20px',
    flexWrap: 'wrap',
    gap: '12px'
  },
  title: {
    fontSize: '20px',
    color: '#333',
    margin: 0
  },
  headerActions: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px'
  },
  select: {
    padding: '8px 12px',
    border: '1px solid #d9d9d9',
    borderRadius: '6px',
    fontSize: '14px',
    background: 'white'
  },
  checkboxLabel: {
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    fontSize: '14px',
    color: '#666',
    cursor: 'pointer'
  },
  refreshBtn: {
    padding: '8px 16px',
    background: '#2a5298',
    color: 'white',
    border: 'none',
    borderRadius: '6px',
    cursor: 'pointer',
    fontSize: '14px'
  },
  cardsContainer: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))',
    gap: '16px',
    marginBottom: '24px'
  },
  card: {
    background: 'white',
    borderRadius: '10px',
    padding: '16px',
    boxShadow: '0 1px 3px rgba(0,0,0,0.1)',
    borderLeft: '4px solid #52c41a',
    cursor: 'pointer',
    transition: 'transform 0.2s, box-shadow 0.2s'
  },
  cardHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '12px'
  },
  cardTitle: {
    fontSize: '15px',
    fontWeight: 600,
    color: '#333'
  },
  statusBadge: {
    padding: '4px 10px',
    borderRadius: '12px',
    fontSize: '12px',
    fontWeight: 500
  },
  cardContent: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: '8px',
    marginBottom: '12px'
  },
  cardItem: {
    display: 'flex',
    flexDirection: 'column',
    gap: '2px'
  },
  cardLabel: {
    fontSize: '12px',
    color: '#999'
  },
  cardValue: {
    fontSize: '14px',
    fontWeight: 500,
    color: '#333'
  },
  cardFooter: {
    fontSize: '12px',
    color: '#999',
    textAlign: 'right'
  },
  tableContainer: {
    background: 'white',
    borderRadius: '10px',
    overflow: 'hidden',
    boxShadow: '0 1px 3px rgba(0,0,0,0.1)'
  },
  tableHeader: {
    padding: '16px 20px',
    borderBottom: '1px solid #f0f0f0'
  },
  tableTitle: {
    fontSize: '16px',
    color: '#333',
    margin: 0
  },
  loading: {
    textAlign: 'center',
    padding: '40px',
    color: '#666'
  },
  empty: {
    textAlign: 'center',
    padding: '60px 20px',
    color: '#999'
  },
  emptyIcon: {
    fontSize: '48px',
    marginBottom: '16px'
  },
  emptyHint: {
    fontSize: '13px',
    marginTop: '8px'
  },
  tableScroll: {
    maxHeight: '500px',
    overflowY: 'auto'
  },
  table: {
    width: '100%',
    borderCollapse: 'collapse'
  },
  thead: {
    background: '#fafafa',
    position: 'sticky',
    top: 0
  },
  th: {
    padding: '12px 16px',
    textAlign: 'left',
    fontWeight: 600,
    fontSize: '13px',
    color: '#666',
    borderBottom: '1px solid #eee',
    whiteSpace: 'nowrap'
  },
  trow: {
    borderBottom: '1px solid #f5f5f5'
  },
  td: {
    padding: '12px 16px',
    fontSize: '13px',
    color: '#333',
    whiteSpace: 'nowrap'
  },
  statusInline: {
    padding: '2px 8px',
    borderRadius: '10px',
    fontSize: '12px',
    fontWeight: 500
  }
}
