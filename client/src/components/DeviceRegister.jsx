import React, { useState } from 'react'
import { registerDevice, reportVibration } from '../api.js'

export default function DeviceRegister() {
  const [deviceForm, setDeviceForm] = useState({
    device_id: '',
    name: '',
    location: '',
    description: ''
  })

  const [dataForm, setDataForm] = useState({
    device_id: '',
    frequency: '50.0',
    amplitude_x: '0.125',
    amplitude_y: '0.098',
    amplitude_z: '0.156',
    velocity_x: '0.002',
    velocity_y: '0.001',
    velocity_z: '0.003',
    temperature: '36.5',
    status: 'normal'
  })

  const [message, setMessage] = useState(null)

  const handleDeviceSubmit = async (e) => {
    e.preventDefault()
    if (!deviceForm.device_id || !deviceForm.name) {
      setMessage({ type: 'error', text: '设备ID和名称为必填项' })
      return
    }
    try {
      const res = await registerDevice(deviceForm)
      if (res.data.success) {
        setMessage({ type: 'success', text: res.data.message })
        setDeviceForm({ device_id: '', name: '', location: '', description: '' })
      }
    } catch (err) {
      setMessage({ type: 'error', text: err.response?.data?.message || '注册失败' })
    }
  }

  const handleDataSubmit = async (e) => {
    e.preventDefault()
    if (!dataForm.device_id) {
      setMessage({ type: 'error', text: '请先输入设备ID' })
      return
    }
    try {
      const res = await reportVibration(dataForm)
      if (res.data.success) {
        setMessage({ type: 'success', text: '数据上报成功' })
      }
    } catch (err) {
      setMessage({ type: 'error', text: err.response?.data?.message || '上报失败' })
    }
  }

  const simulateData = () => {
    const statuses = ['normal', 'normal', 'normal', 'warning', 'danger']
    const randomStatus = statuses[Math.floor(Math.random() * statuses.length)]
    setDataForm(prev => ({
      ...prev,
      frequency: (45 + Math.random() * 20).toFixed(2),
      amplitude_x: (Math.random() * 0.3).toFixed(4),
      amplitude_y: (Math.random() * 0.25).toFixed(4),
      amplitude_z: (Math.random() * 0.4).toFixed(4),
      velocity_x: (Math.random() * 0.01).toFixed(5),
      velocity_y: (Math.random() * 0.008).toFixed(5),
      velocity_z: (Math.random() * 0.012).toFixed(5),
      temperature: (35 + Math.random() * 10).toFixed(1),
      status: randomStatus
    }))
  }

  return (
    <div style={styles.container}>
      {message && (
        <div style={{
          ...styles.message,
          background: message.type === 'success' ? '#d4edda' : '#f8d7da',
          color: message.type === 'success' ? '#155724' : '#721c24'
        }}>
          {message.text}
        </div>
      )}

      <div style={styles.sections}>
        <div style={styles.section}>
          <h3 style={styles.sectionTitle}>➕ 设备注册</h3>
          <p style={styles.sectionDesc}>注册新的振动传感器设备到系统中</p>
          <form onSubmit={handleDeviceSubmit} style={styles.form}>
            <div style={styles.formGroup}>
              <label style={styles.label}>设备ID <span style={styles.required}>*</span></label>
              <input
                type="text"
                value={deviceForm.device_id}
                onChange={(e) => setDeviceForm({ ...deviceForm, device_id: e.target.value })}
                placeholder="例如: SENSOR-001"
                style={styles.input}
              />
            </div>
            <div style={styles.formGroup}>
              <label style={styles.label}>设备名称 <span style={styles.required}>*</span></label>
              <input
                type="text"
                value={deviceForm.name}
                onChange={(e) => setDeviceForm({ ...deviceForm, name: e.target.value })}
                placeholder="例如: 1号压缩机振动传感器"
                style={styles.input}
              />
            </div>
            <div style={styles.formGroup}>
              <label style={styles.label}>安装位置</label>
              <input
                type="text"
                value={deviceForm.location}
                onChange={(e) => setDeviceForm({ ...deviceForm, location: e.target.value })}
                placeholder="例如: A车间-1号工位"
                style={styles.input}
              />
            </div>
            <div style={styles.formGroup}>
              <label style={styles.label}>设备描述</label>
              <textarea
                value={deviceForm.description}
                onChange={(e) => setDeviceForm({ ...deviceForm, description: e.target.value })}
                placeholder="设备的详细描述信息"
                style={styles.textarea}
                rows={3}
              />
            </div>
            <button type="submit" style={styles.submitBtn}>注册设备</button>
          </form>
        </div>

        <div style={styles.section}>
          <h3 style={styles.sectionTitle}>📡 模拟数据上报</h3>
          <p style={styles.sectionDesc}>模拟振动传感器向系统上报数据（可用于测试）</p>
          <form onSubmit={handleDataSubmit} style={styles.form}>
            <div style={styles.formGroup}>
              <label style={styles.label}>设备ID <span style={styles.required}>*</span></label>
              <input
                type="text"
                value={dataForm.device_id}
                onChange={(e) => setDataForm({ ...dataForm, device_id: e.target.value })}
                placeholder="输入已注册的设备ID"
                style={styles.input}
              />
            </div>

            <div style={styles.formRow}>
              <div style={{ ...styles.formGroup, flex: 1 }}>
                <label style={styles.label}>频率 (Hz)</label>
                <input
                  type="number"
                  step="0.01"
                  value={dataForm.frequency}
                  onChange={(e) => setDataForm({ ...dataForm, frequency: e.target.value })}
                  style={styles.input}
                />
              </div>
              <div style={{ ...styles.formGroup, flex: 1 }}>
                <label style={styles.label}>温度 (°C)</label>
                <input
                  type="number"
                  step="0.1"
                  value={dataForm.temperature}
                  onChange={(e) => setDataForm({ ...dataForm, temperature: e.target.value })}
                  style={styles.input}
                />
              </div>
            </div>

            <div style={styles.formSubGroup}>
              <label style={styles.subLabel}>三轴振幅</label>
              <div style={styles.formRow}>
                <div style={{ ...styles.formGroup, flex: 1 }}>
                  <label style={styles.miniLabel}>X</label>
                  <input
                    type="number"
                    step="0.0001"
                    value={dataForm.amplitude_x}
                    onChange={(e) => setDataForm({ ...dataForm, amplitude_x: e.target.value })}
                    style={styles.input}
                  />
                </div>
                <div style={{ ...styles.formGroup, flex: 1 }}>
                  <label style={styles.miniLabel}>Y</label>
                  <input
                    type="number"
                    step="0.0001"
                    value={dataForm.amplitude_y}
                    onChange={(e) => setDataForm({ ...dataForm, amplitude_y: e.target.value })}
                    style={styles.input}
                  />
                </div>
                <div style={{ ...styles.formGroup, flex: 1 }}>
                  <label style={styles.miniLabel}>Z</label>
                  <input
                    type="number"
                    step="0.0001"
                    value={dataForm.amplitude_z}
                    onChange={(e) => setDataForm({ ...dataForm, amplitude_z: e.target.value })}
                    style={styles.input}
                  />
                </div>
              </div>
            </div>

            <div style={styles.formSubGroup}>
              <label style={styles.subLabel}>三轴速度</label>
              <div style={styles.formRow}>
                <div style={{ ...styles.formGroup, flex: 1 }}>
                  <label style={styles.miniLabel}>X</label>
                  <input
                    type="number"
                    step="0.00001"
                    value={dataForm.velocity_x}
                    onChange={(e) => setDataForm({ ...dataForm, velocity_x: e.target.value })}
                    style={styles.input}
                  />
                </div>
                <div style={{ ...styles.formGroup, flex: 1 }}>
                  <label style={styles.miniLabel}>Y</label>
                  <input
                    type="number"
                    step="0.00001"
                    value={dataForm.velocity_y}
                    onChange={(e) => setDataForm({ ...dataForm, velocity_y: e.target.value })}
                    style={styles.input}
                  />
                </div>
                <div style={{ ...styles.formGroup, flex: 1 }}>
                  <label style={styles.miniLabel}>Z</label>
                  <input
                    type="number"
                    step="0.00001"
                    value={dataForm.velocity_z}
                    onChange={(e) => setDataForm({ ...dataForm, velocity_z: e.target.value })}
                    style={styles.input}
                  />
                </div>
              </div>
            </div>

            <div style={styles.formGroup}>
              <label style={styles.label}>状态</label>
              <select
                value={dataForm.status}
                onChange={(e) => setDataForm({ ...dataForm, status: e.target.value })}
                style={styles.input}
              >
                <option value="normal">正常</option>
                <option value="warning">警告</option>
                <option value="danger">危险</option>
              </select>
            </div>

            <div style={styles.buttonRow}>
              <button type="button" onClick={simulateData} style={styles.simulateBtn}>
                🎲 生成随机数据
              </button>
              <button type="submit" style={styles.submitBtn}>上报数据</button>
            </div>
          </form>
        </div>
      </div>
    </div>
  )
}

const styles = {
  container: {
    maxWidth: '1200px'
  },
  message: {
    padding: '12px 16px',
    borderRadius: '6px',
    marginBottom: '16px',
    fontSize: '14px'
  },
  sections: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: '24px'
  },
  section: {
    background: 'white',
    borderRadius: '10px',
    padding: '24px',
    boxShadow: '0 1px 3px rgba(0,0,0,0.1)'
  },
  sectionTitle: {
    fontSize: '17px',
    color: '#333',
    margin: 0,
    marginBottom: '4px'
  },
  sectionDesc: {
    fontSize: '13px',
    color: '#999',
    margin: 0,
    marginBottom: '20px'
  },
  form: {
    display: 'flex',
    flexDirection: 'column',
    gap: '16px'
  },
  formGroup: {
    display: 'flex',
    flexDirection: 'column',
    gap: '6px'
  },
  formRow: {
    display: 'flex',
    gap: '12px'
  },
  formSubGroup: {
    background: '#fafafa',
    borderRadius: '8px',
    padding: '12px',
    display: 'flex',
    flexDirection: 'column',
    gap: '10px'
  },
  label: {
    fontSize: '13px',
    color: '#666',
    fontWeight: 500
  },
  subLabel: {
    fontSize: '13px',
    color: '#2a5298',
    fontWeight: 600
  },
  miniLabel: {
    fontSize: '12px',
    color: '#999'
  },
  required: {
    color: '#ff4d4f'
  },
  input: {
    padding: '10px 12px',
    border: '1px solid #d9d9d9',
    borderRadius: '6px',
    fontSize: '14px',
    outline: 'none'
  },
  textarea: {
    padding: '10px 12px',
    border: '1px solid #d9d9d9',
    borderRadius: '6px',
    fontSize: '14px',
    outline: 'none',
    resize: 'vertical',
    fontFamily: 'inherit'
  },
  buttonRow: {
    display: 'flex',
    gap: '12px'
  },
  submitBtn: {
    flex: 1,
    padding: '12px',
    background: '#2a5298',
    color: 'white',
    border: 'none',
    borderRadius: '6px',
    cursor: 'pointer',
    fontSize: '15px',
    fontWeight: 500
  },
  simulateBtn: {
    padding: '12px 20px',
    background: '#f5f5f5',
    color: '#666',
    border: '1px solid #d9d9d9',
    borderRadius: '6px',
    cursor: 'pointer',
    fontSize: '14px'
  }
}
