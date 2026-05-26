import React, { useState } from 'react'
import DeviceList from './components/DeviceList.jsx'
import RealtimeData from './components/RealtimeData.jsx'
import HistoryChart from './components/HistoryChart.jsx'
import DeviceRegister from './components/DeviceRegister.jsx'
import LogViewer from './components/LogViewer.jsx'
import AlertPanel from './components/AlertPanel.jsx'
import SchedulePanel from './components/SchedulePanel.jsx'

export default function App() {
  const [activeTab, setActiveTab] = useState('realtime')
  const [selectedDevice, setSelectedDevice] = useState(null)

  const tabs = [
    { key: 'realtime', label: '实时数据', icon: '📊' },
    { key: 'history', label: '历史曲线', icon: '📈' },
    { key: 'logs', label: '日志检索', icon: '📋' },
    { key: 'alerts', label: '告警管理', icon: '🔔' },
    { key: 'schedules', label: '任务编排', icon: '⏰' },
    { key: 'devices', label: '设备管理', icon: '⚙️' },
    { key: 'register', label: '设备注册', icon: '➕' }
  ]

  return (
    <div style={styles.app}>
      <header style={styles.header}>
        <h1 style={styles.title}>🔧 车间振动数据采集与展示系统</h1>
        <p style={styles.subtitle}>Vibration Monitoring System</p>
      </header>

      <nav style={styles.tabs}>
        {tabs.map(tab => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            style={{
              ...styles.tab,
              ...(activeTab === tab.key ? styles.tabActive : {})
            }}
          >
            <span style={styles.tabIcon}>{tab.icon}</span>
            {tab.label}
          </button>
        ))}
      </nav>

      <main style={styles.main}>
        {activeTab === 'realtime' && (
          <RealtimeData
            selectedDevice={selectedDevice}
            onSelectDevice={setSelectedDevice}
          />
        )}
        {activeTab === 'history' && (
          <HistoryChart
            selectedDevice={selectedDevice}
            onSelectDevice={setSelectedDevice}
          />
        )}
        {activeTab === 'logs' && (
          <LogViewer />
        )}
        {activeTab === 'alerts' && (
          <AlertPanel />
        )}
        {activeTab === 'schedules' && (
          <SchedulePanel />
        )}
        {activeTab === 'devices' && (
          <DeviceList
            onSelectDevice={setSelectedDevice}
            selectedDevice={selectedDevice}
          />
        )}
        {activeTab === 'register' && (
          <DeviceRegister />
        )}
      </main>

      <footer style={styles.footer}>
        <p>© 2026 车间振动数据采集与展示系统 | Powered by Express + React</p>
      </footer>
    </div>
  )
}

const styles = {
  app: {
    minHeight: '100vh',
    display: 'flex',
    flexDirection: 'column'
  },
  header: {
    background: 'linear-gradient(135deg, #1e3c72 0%, #2a5298 100%)',
    color: 'white',
    padding: '20px 40px',
    boxShadow: '0 2px 8px rgba(0,0,0,0.15)'
  },
  title: {
    fontSize: '24px',
    fontWeight: 600,
    margin: 0
  },
  subtitle: {
    fontSize: '13px',
    opacity: 0.8,
    marginTop: '4px'
  },
  tabs: {
    display: 'flex',
    background: 'white',
    boxShadow: '0 1px 3px rgba(0,0,0,0.1)',
    padding: '0 40px',
    overflowX: 'auto'
  },
  tab: {
    padding: '16px 24px',
    border: 'none',
    background: 'transparent',
    cursor: 'pointer',
    fontSize: '15px',
    color: '#666',
    borderBottom: '3px solid transparent',
    transition: 'all 0.3s',
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    whiteSpace: 'nowrap'
  },
  tabActive: {
    color: '#2a5298',
    borderBottomColor: '#2a5298',
    fontWeight: 500
  },
  tabIcon: {
    fontSize: '18px'
  },
  main: {
    flex: 1,
    padding: '24px 40px',
    background: '#f0f2f5'
  },
  footer: {
    background: '#1a1a2e',
    color: '#888',
    textAlign: 'center',
    padding: '16px',
    fontSize: '13px'
  }
}
