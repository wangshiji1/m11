import React, { useState, useEffect } from 'react'
import { getDevices, deleteDevice } from '../api.js'

export default function DeviceList({ onSelectDevice, selectedDevice }) {
  const [devices, setDevices] = useState([])
  const [loading, setLoading] = useState(true)
  const [message, setMessage] = useState(null)

  const fetchDevices = async () => {
    try {
      setLoading(true)
      const res = await getDevices()
      if (res.data.success) {
        setDevices(res.data.data)
      }
    } catch (err) {
      setMessage({ type: 'error', text: '获取设备列表失败' })
    } finally {
      setLoading(false)
    }
  }

  const handleDelete = async (deviceId) => {
    if (!window.confirm(`确定删除设备 ${deviceId}？相关数据也将被清除。`)) return
    try {
      const res = await deleteDevice(deviceId)
      if (res.data.success) {
        setMessage({ type: 'success', text: res.data.message })
        fetchDevices()
      }
    } catch (err) {
      setMessage({ type: 'error', text: '删除设备失败' })
    }
  }

  useEffect(() => {
    fetchDevices()
  }, [])

  return (
    <div>
      <div style={styles.header}>
        <h2 style={styles.title}>设备列表</h2>
        <button onClick={fetchDevices} style={styles.refreshBtn}>🔄 刷新</button>
      </div>

      {message && (
        <div style={{
          ...styles.message,
          background: message.type === 'success' ? '#d4edda' : '#f8d7da',
          color: message.type === 'success' ? '#155724' : '#721c24'
        }}>
          {message.text}
        </div>
      )}

      {loading ? (
        <div style={styles.loading}>加载中...</div>
      ) : devices.length === 0 ? (
        <div style={styles.empty}>
          <div style={styles.emptyIcon}>📦</div>
          <p>暂无设备，请先注册设备</p>
        </div>
      ) : (
        <div style={styles.tableContainer}>
          <table style={styles.table}>
            <thead>
              <tr style={styles.tableHeader}>
                <th style={styles.th}>设备ID</th>
                <th style={styles.th}>设备名称</th>
                <th style={styles.th}>位置</th>
                <th style={styles.th}>描述</th>
                <th style={styles.th}>创建时间</th>
                <th style={styles.th}>操作</th>
              </tr>
            </thead>
            <tbody>
              {devices.map(device => (
                <tr
                  key={device.id}
                  style={{
                    ...styles.tableRow,
                    ...(selectedDevice?.device_id === device.device_id ? styles.selectedRow : {})
                  }}
                  onClick={() => onSelectDevice && onSelectDevice(device)}
                >
                  <td style={styles.td}>
                    <code style={styles.code}>{device.device_id}</code>
                  </td>
                  <td style={styles.td}>{device.name}</td>
                  <td style={styles.td}>{device.location || '-'}</td>
                  <td style={styles.td}>{device.description || '-'}</td>
                  <td style={styles.td}>{new Date(device.created_at).toLocaleString('zh-CN')}</td>
                  <td style={styles.td}>
                    <button
                      onClick={(e) => { e.stopPropagation(); handleDelete(device.device_id) }}
                      style={styles.deleteBtn}
                    >
                      删除
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

const styles = {
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '20px'
  },
  title: {
    fontSize: '20px',
    color: '#333',
    margin: 0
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
  message: {
    padding: '12px 16px',
    borderRadius: '6px',
    marginBottom: '16px',
    fontSize: '14px'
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
  tableContainer: {
    background: 'white',
    borderRadius: '10px',
    overflow: 'hidden',
    boxShadow: '0 1px 3px rgba(0,0,0,0.1)'
  },
  table: {
    width: '100%',
    borderCollapse: 'collapse'
  },
  tableHeader: {
    background: '#fafafa'
  },
  th: {
    padding: '14px 16px',
    textAlign: 'left',
    fontWeight: 600,
    fontSize: '13px',
    color: '#666',
    borderBottom: '1px solid #eee'
  },
  tableRow: {
    cursor: 'pointer',
    transition: 'background 0.2s'
  },
  selectedRow: {
    background: '#e6f0fa'
  },
  td: {
    padding: '14px 16px',
    fontSize: '14px',
    color: '#333',
    borderBottom: '1px solid #f5f5f5'
  },
  code: {
    background: '#f5f5f5',
    padding: '4px 8px',
    borderRadius: '4px',
    fontSize: '13px',
    color: '#c7254e'
  },
  deleteBtn: {
    padding: '6px 12px',
    background: '#ff4d4f',
    color: 'white',
    border: 'none',
    borderRadius: '4px',
    cursor: 'pointer',
    fontSize: '13px'
  }
}
