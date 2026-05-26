import React, { useState, useEffect, useCallback, useMemo } from 'react'
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  AreaChart,
  Area
} from 'recharts'
import { getHistoryData, getDevices } from '../api.js'

const MAX_RENDER_POINTS = 500

const downsampleData = (data, maxPoints) => {
  if (data.length <= maxPoints) return data

  const step = data.length / maxPoints
  const sampled = []

  for (let i = 0; i < maxPoints; i++) {
    const startIdx = Math.floor(i * step)
    const endIdx = Math.floor((i + 1) * step)
    const bucket = data.slice(startIdx, endIdx)

    if (bucket.length === 0) continue

    const first = bucket[0]
    const avgObj = {
      ...first,
      frequency: bucket.reduce((s, d) => s + (d.frequency || 0), 0) / bucket.length,
      amplitude_x: bucket.reduce((s, d) => s + (d.amplitude_x || 0), 0) / bucket.length,
      amplitude_y: bucket.reduce((s, d) => s + (d.amplitude_y || 0), 0) / bucket.length,
      amplitude_z: bucket.reduce((s, d) => s + (d.amplitude_z || 0), 0) / bucket.length,
      velocity_x: bucket.reduce((s, d) => s + (d.velocity_x || 0), 0) / bucket.length,
      velocity_y: bucket.reduce((s, d) => s + (d.velocity_y || 0), 0) / bucket.length,
      velocity_z: bucket.reduce((s, d) => s + (d.velocity_z || 0), 0) / bucket.length,
      temperature: bucket.some(d => d.temperature !== null && d.temperature !== undefined)
        ? bucket.filter(d => d.temperature !== null && d.temperature !== undefined)
            .reduce((s, d) => s + d.temperature, 0) /
          bucket.filter(d => d.temperature !== null && d.temperature !== undefined).length
        : null
    }
    sampled.push(avgObj)
  }

  return sampled
}

export default function HistoryChart({ selectedDevice, onSelectDevice }) {
  const [rawData, setRawData] = useState([])
  const [devices, setDevices] = useState([])
  const [loading, setLoading] = useState(false)
  const [deviceId, setDeviceId] = useState(selectedDevice?.device_id || '')
  const [startTime, setStartTime] = useState(() => {
    const d = new Date()
    d.setHours(d.getHours() - 1)
    return d.toISOString().slice(0, 16)
  })
  const [endTime, setEndTime] = useState(() => new Date().toISOString().slice(0, 16))
  const [metric, setMetric] = useState('amplitude')
  const [sampledInfo, setSampledInfo] = useState(null)

  const displayData = useMemo(() => {
    if (rawData.length === 0) return []
    return downsampleData(rawData, MAX_RENDER_POINTS)
  }, [rawData])

  const fetchData = useCallback(async () => {
    if (!deviceId) return
    try {
      setLoading(true)
      const res = await getHistoryData({
        device_id: deviceId,
        start_time: startTime ? new Date(startTime).toISOString() : undefined,
        end_time: endTime ? new Date(endTime).toISOString() : undefined,
        max_points: MAX_RENDER_POINTS
      })
      if (res.data.success) {
        const chartData = res.data.data.map(item => ({
          ...item,
          time: new Date(item.timestamp).toLocaleTimeString('zh-CN'),
          fullTime: new Date(item.timestamp).toLocaleString('zh-CN')
        }))
        setRawData(chartData)
        if (res.data.sampled) {
          setSampledInfo({
            total: res.data.total,
            returned: res.data.returned,
            bucketSize: res.data.bucket_size,
            backendSampled: true
          })
        } else {
          setSampledInfo({
            total: res.data.total || chartData.length,
            returned: res.data.returned || chartData.length,
            backendSampled: false,
            frontendSampled: chartData.length > MAX_RENDER_POINTS
          })
        }
      }
    } catch (err) {
      console.error('获取历史数据失败:', err)
    } finally {
      setLoading(false)
    }
  }, [deviceId, startTime, endTime])

  useEffect(() => {
    getDevices().then(res => {
      if (res.data.success) setDevices(res.data.data)
    })
  }, [])

  useEffect(() => {
    if (selectedDevice) {
      setDeviceId(selectedDevice.device_id)
    }
  }, [selectedDevice])

  useEffect(() => {
    if (deviceId) fetchData()
  }, [deviceId, fetchData])

  const formatTime = (label) => {
    const parts = label.split(':')
    return `${parts[0]}:${parts[1]}`
  }

  const computeStats = (key) => {
    const values = rawData.map(d => d[key]).filter(v => v !== null && v !== undefined)
    if (values.length === 0) return { max: 0, min: 0, avg: 0 }
    const max = Math.max(...values)
    const min = Math.min(...values)
    const avg = values.reduce((a, b) => a + b, 0) / values.length
    return { max, min, avg }
  }

  return (
    <div>
      <div style={styles.header}>
        <h2 style={styles.title}>📈 历史曲线分析</h2>
        <button onClick={fetchData} disabled={!deviceId || loading} style={styles.queryBtn}>
          {loading ? '查询中...' : '🔍 查询'}
        </button>
      </div>

      <div style={styles.filterBar}>
        <div style={styles.filterItem}>
          <label style={styles.label}>选择设备</label>
          <select
            value={deviceId}
            onChange={(e) => setDeviceId(e.target.value)}
            style={styles.select}
          >
            <option value="">请选择设备</option>
            {devices.map(d => (
              <option key={d.device_id} value={d.device_id}>{d.name}</option>
            ))}
          </select>
        </div>

        <div style={styles.filterItem}>
          <label style={styles.label}>开始时间</label>
          <input
            type="datetime-local"
            value={startTime}
            onChange={(e) => setStartTime(e.target.value)}
            style={styles.input}
          />
        </div>

        <div style={styles.filterItem}>
          <label style={styles.label}>结束时间</label>
          <input
            type="datetime-local"
            value={endTime}
            onChange={(e) => setEndTime(e.target.value)}
            style={styles.input}
          />
        </div>

        <div style={styles.filterItem}>
          <label style={styles.label}>指标类型</label>
          <select
            value={metric}
            onChange={(e) => setMetric(e.target.value)}
            style={styles.select}
          >
            <option value="amplitude">振幅 (X/Y/Z)</option>
            <option value="velocity">速度 (X/Y/Z)</option>
            <option value="frequency">频率</option>
            <option value="temperature">温度</option>
          </select>
        </div>

        <div style={styles.quickTime}>
          <label style={styles.label}>快速选择</label>
          <div style={styles.quickButtons}>
            <button onClick={() => {
              const d = new Date()
              setEndTime(d.toISOString().slice(0, 16))
              d.setHours(d.getHours() - 1)
              setStartTime(d.toISOString().slice(0, 16))
            }} style={styles.quickBtn}>近1小时</button>
            <button onClick={() => {
              const d = new Date()
              setEndTime(d.toISOString().slice(0, 16))
              d.setHours(d.getHours() - 6)
              setStartTime(d.toISOString().slice(0, 16))
            }} style={styles.quickBtn}>近6小时</button>
            <button onClick={() => {
              const d = new Date()
              setEndTime(d.toISOString().slice(0, 16))
              d.setDate(d.getDate() - 1)
              setStartTime(d.toISOString().slice(0, 16))
            }} style={styles.quickBtn}>近24小时</button>
          </div>
        </div>
      </div>

      <div style={styles.chartContainer}>
        {!deviceId ? (
          <div style={styles.empty}>
            <div style={styles.emptyIcon}>📊</div>
            <p>请先选择设备以查看历史数据</p>
          </div>
        ) : loading ? (
          <div style={styles.empty}>
            <div style={styles.emptyIcon}>⏳</div>
            <p>加载数据中...</p>
          </div>
        ) : rawData.length === 0 ? (
          <div style={styles.empty}>
            <div style={styles.emptyIcon}>📭</div>
            <p>所选时间段内暂无数据</p>
          </div>
        ) : (
          <>
            <div style={styles.chartHeader}>
              <h3 style={styles.chartTitle}>
                {metric === 'amplitude' ? '振幅趋势' :
                 metric === 'velocity' ? '速度趋势' :
                 metric === 'frequency' ? '频率趋势' : '温度趋势'}
              </h3>
              <div style={styles.dataInfo}>
                {sampledInfo && (
                  <span style={styles.dataCount}>
                    共 {sampledInfo.total.toLocaleString()} 条
                    {sampledInfo.backendSampled && (
                      <span style={styles.sampledBadge}>后端降采样至 {sampledInfo.returned} 条</span>
                    )}
                    {!sampledInfo.backendSampled && sampledInfo.frontendSampled && (
                      <span style={styles.sampledBadge}>图表显示 {MAX_RENDER_POINTS} 个采样点</span>
                    )}
                    {!sampledInfo.backendSampled && !sampledInfo.frontendSampled && (
                      <span style={styles.dataCount}>图表显示全部数据</span>
                    )}
                  </span>
                )}
              </div>
            </div>

            {displayData.length > 0 && (
              <div style={styles.chartWrapper}>
                <ResponsiveContainer width="100%" height={320}>
                  <AreaChart data={displayData} margin={{ top: 20, right: 30, left: 0, bottom: 5 }}>
                    <defs>
                      <linearGradient id="colorX" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#1890ff" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="#1890ff" stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="colorY" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#52c41a" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="#52c41a" stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="colorZ" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#faad14" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="#faad14" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                    <XAxis
                      dataKey="time"
                      tick={{ fontSize: 11, fill: '#666' }}
                      tickFormatter={formatTime}
                      interval={Math.max(0, Math.floor(displayData.length / 10) - 1)}
                    />
                    <YAxis tick={{ fontSize: 11, fill: '#666' }} />
                    <Tooltip
                      labelFormatter={(label, payload) => payload?.[0]?.payload?.fullTime || label}
                      contentStyle={{ borderRadius: '8px', border: '1px solid #e0e0e0' }}
                    />
                    <Legend />
                    {metric === 'amplitude' && (
                      <>
                        <Area type="monotone" dataKey="amplitude_x" stroke="#1890ff" fill="url(#colorX)" name="X振幅" strokeWidth={2} dot={false} />
                        <Area type="monotone" dataKey="amplitude_y" stroke="#52c41a" fill="url(#colorY)" name="Y振幅" strokeWidth={2} dot={false} />
                        <Area type="monotone" dataKey="amplitude_z" stroke="#faad14" fill="url(#colorZ)" name="Z振幅" strokeWidth={2} dot={false} />
                      </>
                    )}
                    {metric === 'velocity' && (
                      <>
                        <Area type="monotone" dataKey="velocity_x" stroke="#1890ff" fill="url(#colorX)" name="X速度" strokeWidth={2} dot={false} />
                        <Area type="monotone" dataKey="velocity_y" stroke="#52c41a" fill="url(#colorY)" name="Y速度" strokeWidth={2} dot={false} />
                        <Area type="monotone" dataKey="velocity_z" stroke="#faad14" fill="url(#colorZ)" name="Z速度" strokeWidth={2} dot={false} />
                      </>
                    )}
                    {metric === 'frequency' && (
                      <Area type="monotone" dataKey="frequency" stroke="#722ed1" fill="url(#colorX)" name="频率(Hz)" strokeWidth={2} dot={false} />
                    )}
                    {metric === 'temperature' && (
                      <Area type="monotone" dataKey="temperature" stroke="#f5222d" fill="url(#colorX)" name="温度(°C)" strokeWidth={2} dot={false} />
                    )}
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}

            {(metric === 'amplitude' || metric === 'velocity') && rawData.length > 0 && (
              <div style={styles.summary}>
                <h4 style={styles.summaryTitle}>数据统计（基于全部原始数据）</h4>
                <div style={styles.summaryGrid}>
                  {['x', 'y', 'z'].map(axis => {
                    const key = metric === 'amplitude' ? `amplitude_${axis}` : `velocity_${axis}`
                    const stats = computeStats(key)
                    return (
                      <div key={axis} style={styles.summaryCard}>
                        <div style={styles.summaryAxis}>{axis.toUpperCase()} 轴</div>
                        <div style={styles.summaryStats}>
                          <div><span style={styles.statLabel}>最大</span> <strong>{stats.max.toFixed(4)}</strong></div>
                          <div><span style={styles.statLabel}>最小</span> <strong>{stats.min.toFixed(4)}</strong></div>
                          <div><span style={styles.statLabel}>平均</span> <strong>{stats.avg.toFixed(4)}</strong></div>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            )}
          </>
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
    marginBottom: '20px'
  },
  title: {
    fontSize: '20px',
    color: '#333',
    margin: 0
  },
  queryBtn: {
    padding: '10px 20px',
    background: '#2a5298',
    color: 'white',
    border: 'none',
    borderRadius: '6px',
    cursor: 'pointer',
    fontSize: '14px'
  },
  filterBar: {
    background: 'white',
    borderRadius: '10px',
    padding: '20px',
    marginBottom: '20px',
    boxShadow: '0 1px 3px rgba(0,0,0,0.1)',
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
    gap: '16px'
  },
  filterItem: {
    display: 'flex',
    flexDirection: 'column',
    gap: '6px'
  },
  label: {
    fontSize: '13px',
    color: '#666',
    fontWeight: 500
  },
  select: {
    padding: '8px 12px',
    border: '1px solid #d9d9d9',
    borderRadius: '6px',
    fontSize: '14px',
    background: 'white'
  },
  input: {
    padding: '8px 12px',
    border: '1px solid #d9d9d9',
    borderRadius: '6px',
    fontSize: '14px'
  },
  quickTime: {
    gridColumn: '1 / -1',
    display: 'flex',
    flexDirection: 'column',
    gap: '6px'
  },
  quickButtons: {
    display: 'flex',
    gap: '8px'
  },
  quickBtn: {
    padding: '6px 14px',
    background: '#f5f5f5',
    border: '1px solid #d9d9d9',
    borderRadius: '4px',
    cursor: 'pointer',
    fontSize: '13px'
  },
  chartContainer: {
    background: 'white',
    borderRadius: '10px',
    padding: '24px',
    boxShadow: '0 1px 3px rgba(0,0,0,0.1)',
    minHeight: '400px'
  },
  chartHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '16px'
  },
  chartTitle: {
    fontSize: '16px',
    color: '#333',
    margin: 0
  },
  dataInfo: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px'
  },
  dataCount: {
    fontSize: '13px',
    color: '#666'
  },
  sampledBadge: {
    display: 'inline-block',
    marginLeft: '8px',
    padding: '2px 8px',
    background: '#fffbe6',
    border: '1px solid #ffe58f',
    borderRadius: '4px',
    fontSize: '12px',
    color: '#d48806'
  },
  chartWrapper: {
    width: '100%'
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
  summary: {
    marginTop: '24px',
    paddingTop: '20px',
    borderTop: '1px solid #f0f0f0'
  },
  summaryTitle: {
    fontSize: '15px',
    color: '#333',
    marginBottom: '16px'
  },
  summaryGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, 1fr)',
    gap: '16px'
  },
  summaryCard: {
    background: '#fafafa',
    borderRadius: '8px',
    padding: '16px'
  },
  summaryAxis: {
    fontSize: '14px',
    fontWeight: 600,
    color: '#2a5298',
    marginBottom: '12px'
  },
  summaryStats: {
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
    fontSize: '13px',
    color: '#666'
  },
  statLabel: {
    color: '#999',
    marginRight: '8px'
  }
}
