import React, { useState, useEffect } from 'react';
import { searchLogs, getDevices, reportLog } from '../api';

const LEVEL_COLORS = {
  info: '#52c41a',
  warning: '#faad14',
  error: '#f5222d',
  debug: '#1890ff',
  critical: '#722ed1'
};

const LEVEL_LABELS = {
  info: 'INFO',
  warning: 'WARN',
  error: 'ERROR',
  debug: 'DEBUG',
  critical: 'CRIT'
};

function LogViewer() {
  const [logs, setLogs] = useState([]);
  const [devices, setDevices] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [filters, setFilters] = useState({
    device_id: '',
    level: '',
    keyword: '',
    start_time: '',
    end_time: '',
    limit: 100,
    offset: 0
  });
  const [showReportModal, setShowReportModal] = useState(false);
  const [newLog, setNewLog] = useState({
    device_id: '',
    node_id: '',
    level: 'info',
    message: '',
    tag: ''
  });

  useEffect(() => {
    loadDevices();
    loadLogs();
  }, []);

  const loadDevices = async () => {
    try {
      const res = await getDevices();
      if (res.success) setDevices(res.data);
    } catch (err) {
      console.error('加载设备列表失败:', err);
    }
  };

  const loadLogs = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      Object.entries(filters).forEach(([k, v]) => {
        if (v) params.append(k, v);
      });
      const res = await searchLogs(params.toString());
      if (res.success) {
        setLogs(res.data || []);
        setTotal(res.total || 0);
      }
    } catch (err) {
      console.error('加载日志失败:', err);
    }
    setLoading(false);
  };

  const handleSearch = () => {
    setFilters(f => ({ ...f, offset: 0 }));
    setTimeout(loadLogs, 0);
  };

  const handleReset = () => {
    setFilters({
      device_id: '',
      level: '',
      keyword: '',
      start_time: '',
      end_time: '',
      limit: 100,
      offset: 0
    });
  };

  const handlePageChange = (newOffset) => {
    setFilters(f => ({ ...f, offset: newOffset }));
    setTimeout(loadLogs, 0);
  };

  const handleReportLog = async () => {
    if (!newLog.message) {
      alert('请输入日志消息');
      return;
    }
    try {
      const res = await reportLog(newLog);
      if (res.success) {
        alert('日志上报成功');
        setShowReportModal(false);
        setNewLog({ device_id: '', node_id: '', level: 'info', message: '', tag: '' });
        loadLogs();
      }
    } catch (err) {
      alert('日志上报失败: ' + err.message);
    }
  };

  const formatTime = (ts) => {
    if (!ts) return '-';
    return new Date(ts).toLocaleString('zh-CN');
  };

  const totalPages = Math.ceil(total / filters.limit);
  const currentPage = Math.floor(filters.offset / filters.limit) + 1;

  return (
    <div style={{ padding: '20px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
        <h2 style={{ margin: 0 }}>📋 日志检索</h2>
        <div style={{ display: 'flex', gap: '10px' }}>
          <button
            onClick={() => setShowReportModal(true)}
            style={styles.primaryBtn}
          >
            + 上报日志
          </button>
        </div>
      </div>

      <div style={styles.filterCard}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '15px' }}>
          <div>
            <label style={styles.label}>设备</label>
            <select
              value={filters.device_id}
              onChange={e => setFilters(f => ({ ...f, device_id: e.target.value }))}
              style={styles.select}
            >
              <option value="">全部设备</option>
              {devices.map(d => (
                <option key={d.device_id} value={d.device_id}>{d.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label style={styles.label}>级别</label>
            <select
              value={filters.level}
              onChange={e => setFilters(f => ({ ...f, level: e.target.value }))}
              style={styles.select}
            >
              <option value="">全部级别</option>
              <option value="info">INFO</option>
              <option value="warning">WARN</option>
              <option value="error">ERROR</option>
              <option value="debug">DEBUG</option>
              <option value="critical">CRITICAL</option>
            </select>
          </div>
          <div>
            <label style={styles.label}>关键词</label>
            <input
              type="text"
              value={filters.keyword}
              onChange={e => setFilters(f => ({ ...f, keyword: e.target.value }))}
              placeholder="搜索消息或标签..."
              style={styles.input}
              onKeyPress={e => e.key === 'Enter' && handleSearch()}
            />
          </div>
          <div>
            <label style={styles.label}>开始时间</label>
            <input
              type="datetime-local"
              value={filters.start_time}
              onChange={e => setFilters(f => ({ ...f, start_time: e.target.value ? new Date(e.target.value).toISOString() : '' }))}
              style={styles.input}
            />
          </div>
          <div>
            <label style={styles.label}>结束时间</label>
            <input
              type="datetime-local"
              value={filters.end_time}
              onChange={e => setFilters(f => ({ ...f, end_time: e.target.value ? new Date(e.target.value).toISOString() : '' }))}
              style={styles.input}
            />
          </div>
        </div>
        <div style={{ display: 'flex', gap: '10px', marginTop: '15px' }}>
          <button onClick={handleSearch} style={styles.primaryBtn}>🔍 搜索</button>
          <button onClick={handleReset} style={styles.secondaryBtn}>重置</button>
        </div>
      </div>

      <div style={styles.resultInfo}>
        共 <strong>{total}</strong> 条日志，当前显示第 {currentPage} 页
      </div>

      <div style={styles.tableContainer}>
        <table style={styles.table}>
          <thead>
            <tr style={styles.tableHeader}>
              <th style={{ width: '120px' }}>时间</th>
              <th style={{ width: '80px' }}>级别</th>
              <th style={{ width: '120px' }}>设备</th>
              <th style={{ width: '100px' }}>节点</th>
              <th>消息</th>
              <th style={{ width: '100px' }}>标签</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan="6" style={{ textAlign: 'center', padding: '40px' }}>加载中...</td></tr>
            ) : logs.length === 0 ? (
              <tr><td colSpan="6" style={{ textAlign: 'center', padding: '40px', color: '#999' }}>暂无日志数据</td></tr>
            ) : (
              logs.map(log => (
                <tr key={log.id} style={styles.tableRow}>
                  <td style={styles.td}>{formatTime(log.timestamp)}</td>
                  <td style={styles.td}>
                    <span style={{
                      backgroundColor: LEVEL_COLORS[log.level] || '#999',
                      color: '#fff',
                      padding: '2px 8px',
                      borderRadius: '3px',
                      fontSize: '12px',
                      fontWeight: 'bold'
                    }}>
                      {LEVEL_LABELS[log.level] || log.level}
                    </span>
                  </td>
                  <td style={styles.td}>{log.device_id || '-'}</td>
                  <td style={styles.td}>{log.node_id || '-'}</td>
                  <td style={{ ...styles.td, whiteSpace: 'pre-wrap', wordBreak: 'break-all' }}>{log.message}</td>
                  <td style={styles.td}>
                    {log.tag && (
                      <span style={styles.tag}>{log.tag}</span>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {totalPages > 1 && (
        <div style={styles.pagination}>
          <button
            disabled={currentPage <= 1}
            onClick={() => handlePageChange(filters.offset - filters.limit)}
            style={styles.pageBtn}
          >
            上一页
          </button>
          <span>第 {currentPage} / {totalPages} 页</span>
          <button
            disabled={currentPage >= totalPages}
            onClick={() => handlePageChange(filters.offset + filters.limit)}
            style={styles.pageBtn}
          >
            下一页
          </button>
        </div>
      )}

      {showReportModal && (
        <div style={styles.modalOverlay}>
          <div style={styles.modal}>
            <h3 style={{ margin: '0 0 20px 0' }}>上报日志</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div>
                <label style={styles.label}>设备</label>
                <select
                  value={newLog.device_id}
                  onChange={e => setNewLog(l => ({ ...l, device_id: e.target.value }))}
                  style={styles.select}
                >
                  <option value="">无关联设备</option>
                  {devices.map(d => (
                    <option key={d.device_id} value={d.device_id}>{d.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label style={styles.label}>节点ID</label>
                <input
                  type="text"
                  value={newLog.node_id}
                  onChange={e => setNewLog(l => ({ ...l, node_id: e.target.value }))}
                  placeholder="如 NODE-001"
                  style={styles.input}
                />
              </div>
              <div>
                <label style={styles.label}>级别</label>
                <select
                  value={newLog.level}
                  onChange={e => setNewLog(l => ({ ...l, level: e.target.value }))}
                  style={styles.select}
                >
                  <option value="info">INFO</option>
                  <option value="warning">WARN</option>
                  <option value="error">ERROR</option>
                  <option value="debug">DEBUG</option>
                  <option value="critical">CRITICAL</option>
                </select>
              </div>
              <div>
                <label style={styles.label}>标签</label>
                <input
                  type="text"
                  value={newLog.tag}
                  onChange={e => setNewLog(l => ({ ...l, tag: e.target.value }))}
                  placeholder="如 startup, error, sensor"
                  style={styles.input}
                />
              </div>
              <div>
                <label style={styles.label}>消息内容 *</label>
                <textarea
                  value={newLog.message}
                  onChange={e => setNewLog(l => ({ ...l, message: e.target.value }))}
                  placeholder="输入日志消息..."
                  rows={3}
                  style={{ ...styles.input, resize: 'vertical' }}
                />
              </div>
            </div>
            <div style={{ display: 'flex', gap: '10px', marginTop: '20px', justifyContent: 'flex-end' }}>
              <button onClick={() => setShowReportModal(false)} style={styles.secondaryBtn}>取消</button>
              <button onClick={handleReportLog} style={styles.primaryBtn}>提交</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

const styles = {
  filterCard: {
    backgroundColor: '#fff',
    borderRadius: '8px',
    padding: '20px',
    marginBottom: '20px',
    boxShadow: '0 1px 3px rgba(0,0,0,0.1)'
  },
  label: {
    display: 'block',
    marginBottom: '5px',
    fontSize: '13px',
    color: '#666',
    fontWeight: '500'
  },
  input: {
    width: '100%',
    padding: '8px 12px',
    border: '1px solid #d9d9d9',
    borderRadius: '4px',
    fontSize: '14px',
    boxSizing: 'border-box'
  },
  select: {
    width: '100%',
    padding: '8px 12px',
    border: '1px solid #d9d9d9',
    borderRadius: '4px',
    fontSize: '14px',
    backgroundColor: '#fff',
    boxSizing: 'border-box'
  },
  primaryBtn: {
    padding: '8px 16px',
    backgroundColor: '#1890ff',
    color: '#fff',
    border: 'none',
    borderRadius: '4px',
    cursor: 'pointer',
    fontSize: '14px'
  },
  secondaryBtn: {
    padding: '8px 16px',
    backgroundColor: '#f0f0f0',
    color: '#333',
    border: '1px solid #d9d9d9',
    borderRadius: '4px',
    cursor: 'pointer',
    fontSize: '14px'
  },
  resultInfo: {
    marginBottom: '10px',
    color: '#666',
    fontSize: '14px'
  },
  tableContainer: {
    backgroundColor: '#fff',
    borderRadius: '8px',
    overflow: 'hidden',
    boxShadow: '0 1px 3px rgba(0,0,0,0.1)'
  },
  table: {
    width: '100%',
    borderCollapse: 'collapse',
    fontSize: '14px'
  },
  tableHeader: {
    backgroundColor: '#fafafa',
    borderBottom: '2px solid #f0f0f0'
  },
  tableRow: {
    borderBottom: '1px solid #f0f0f0'
  },
  td: {
    padding: '10px 12px',
    textAlign: 'left',
    verticalAlign: 'top'
  },
  tag: {
    backgroundColor: '#e6f7ff',
    color: '#1890ff',
    padding: '2px 8px',
    borderRadius: '3px',
    fontSize: '12px'
  },
  pagination: {
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    gap: '15px',
    marginTop: '20px'
  },
  pageBtn: {
    padding: '6px 12px',
    backgroundColor: '#fff',
    border: '1px solid #d9d9d9',
    borderRadius: '4px',
    cursor: 'pointer'
  },
  modalOverlay: {
    position: 'fixed',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.5)',
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 1000
  },
  modal: {
    backgroundColor: '#fff',
    borderRadius: '8px',
    padding: '24px',
    width: '500px',
    maxHeight: '80vh',
    overflow: 'auto'
  }
};

export default LogViewer;
