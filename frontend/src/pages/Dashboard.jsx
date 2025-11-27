import React, { useState, useEffect } from 'react'
import api from '../api/api'
import '../styles/dashboard.css'

const formatSeconds = value => `${value}s`
const formatPercent = value => `${Math.round(value * 100)}%`

const alertMetricsConfig = [
  { key: 'total', label: 'Alertas totais', color: '#f97316' },
  { key: 'critical', label: 'Críticos', color: '#ef4444' }
]

function SingleMetricLineChart({ data, color, valueFormatter = value => value, height = 200 }) {
  if (!data.length) return null

  const width = 420
  const padding = 18
  const values = data.map(point => point.value)
  const min = Math.min(...values)
  const max = Math.max(...values)
  const range = max - min || 1
  const stepX = data.length > 1 ? (width - padding * 2) / (data.length - 1) : 0

  const points = data
    .map((point, index) => {
      const x = padding + stepX * index
      const y = height - padding - ((point.value - min) / range) * (height - padding * 2)
      return `${index === 0 ? 'M' : 'L'}${x},${y}`
    })
    .join(' ')

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="chart-svg">
      <rect
        x={padding}
        y={padding}
        width={width - padding * 2}
        height={height - padding * 2}
        className="chart-grid"
      />
      <path d={`${points}`} stroke={color} fill="none" strokeWidth={2.5} className="chart-line" />
      <path
        d={`${points} L${padding + stepX * (data.length - 1)},${height - padding} L${padding},${height - padding} Z`}
        fill={color}
        opacity={0.12}
      />
      {data.map((point, index) => {
        const x = padding + stepX * index
        const y = height - padding - ((point.value - min) / range) * (height - padding * 2)
        return (
          <g key={point.timestamp}>
            <circle cx={x} cy={y} r={4} fill={color} />
            <text x={x} y={height - 4} className="chart-label">
              {point.timestamp}
            </text>
          </g>
        )
      })}
    </svg>
  )
}

function HorizontalBarChart({ data }) {
  const max = Math.max(...data.map(item => item.missing)) || 1

  return (
    <div className="horizontal-bar-chart">
      {data.map(item => (
        <div key={item.label} className="horizontal-bar-row">
          <span className="horizontal-bar-label">{item.label}</span>
          <div className="horizontal-bar-track">
            <div
              className="horizontal-bar-fill"
              style={{ width: `${(item.missing / max) * 100}%` }}
            />
          </div>
          <span className="horizontal-bar-value">{item.missing}</span>
        </div>
      ))}
    </div>
  )
}

function BoxPlot({ stats }) {
  const width = 420
  const height = 140
  const padding = 36
  const centerY = height / 2

  const domainMin = 0
  const domainMax = Math.max(stats.max, 1)
  const scale = value => padding + ((value - domainMin) / (domainMax - domainMin)) * (width - padding * 2)

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="chart-svg">
      <rect
        x={padding}
        y={padding / 2}
        width={width - padding * 2}
        height={height - padding}
        className="chart-grid"
      />
      <line x1={scale(stats.min)} x2={scale(stats.max)} y1={centerY} y2={centerY} className="boxplot-whisker" />
      <rect
        x={scale(stats.q1)}
        y={centerY - 26}
        width={scale(stats.q3) - scale(stats.q1)}
        height={52}
        className="boxplot-box"
      />
      <line x1={scale(stats.median)} x2={scale(stats.median)} y1={centerY - 26} y2={centerY + 26} className="boxplot-median" />
      <line x1={scale(stats.min)} x2={scale(stats.min)} y1={centerY - 16} y2={centerY + 16} className="boxplot-cap" />
      <line x1={scale(stats.max)} x2={scale(stats.max)} y1={centerY - 16} y2={centerY + 16} className="boxplot-cap" />
      <text x={scale(stats.min)} y={centerY + 40} className="chart-label" textAnchor="middle">
        {stats.min}s
      </text>
      <text x={scale(stats.q1)} y={centerY + 40} className="chart-label" textAnchor="middle">
        {stats.q1}s
      </text>
      <text x={scale(stats.median)} y={centerY + 40} className="chart-label" textAnchor="middle">
        {stats.median}s
      </text>
      <text x={scale(stats.q3)} y={centerY + 40} className="chart-label" textAnchor="middle">
        {stats.q3}s
      </text>
      <text x={scale(stats.max)} y={centerY + 40} className="chart-label" textAnchor="middle">
        {stats.max}s
      </text>
    </svg>
  )
}

function MultiMetricLineChart({ data, metrics }) {
  if (!data.length) return null

  const width = 520
  const height = 220
  const padding = 12

  const values = metrics.flatMap(metric => data.map(point => point[metric.key]))
  const min = Math.min(...values)
  const max = Math.max(...values)
  const range = max - min || 1
  const stepX = data.length > 1 ? (width - padding * 2) / (data.length - 1) : 0

  const buildPath = key => {
    return data
      .map((point, index) => {
        const x = padding + stepX * index
        const y = height - padding - ((point[key] - min) / range) * (height - padding * 2)
        return `${index === 0 ? 'M' : 'L'}${x},${y}`
      })
      .join(' ')
  }

  return (
    <div className="chart-card">
      <svg viewBox={`0 0 ${width} ${height}`} className="chart-svg">
        <rect
          x={padding}
          y={padding}
          width={width - padding * 2}
          height={height - padding * 2}
          className="chart-grid"
        />
        {metrics.map(metric => (
          <path
            key={metric.key}
            d={buildPath(metric.key)}
            stroke={metric.color}
            fill="none"
            strokeWidth={2.5}
            className="chart-line"
          />
        ))}
        {data.map((point, index) => {
          const x = padding + stepX * index
          return (
            <text key={point.timestamp} x={x} y={height - 4} className="chart-label">
              {point.timestamp}
            </text>
          )
        })}
      </svg>
      <div className="chart-legend">
        {metrics.map(metric => (
          <div key={metric.key} className="legend-item">
            <span className="legend-dot" style={{ backgroundColor: metric.color }} />
            {metric.label}
          </div>
        ))}
      </div>
    </div>
  )
}

function Gauge({ value, label = 'Conformidade' }) {
  const percentage = Math.round(value * 100)
  return (
    <div className="gauge" role="meter" aria-valuenow={percentage} aria-valuemin={0} aria-valuemax={100}>
      <div className="gauge-needle" style={{ transform: `rotate(${percentage * 1.8 - 90}deg)` }} />
      <div className="gauge-center">
        <span>{percentage}%</span>
        <small>{label}</small>
      </div>
    </div>
  )
}

function PieChart({ compliant, nonCompliant }) {
  const total = compliant + nonCompliant || 1
  const compliantAngle = (compliant / total) * 360
  return (
    <div
      className="pie-chart"
      style={{
        background: `conic-gradient(#22c55e 0deg ${compliantAngle}deg, #ef4444 ${compliantAngle}deg 360deg)`
      }}
    >
      <div className="pie-label">
        <strong>{Math.round((compliant / total) * 100)}%</strong>
        <span>Compliant</span>
      </div>
    </div>
  )
}

export default function Dashboard() {
  const [dashboardData, setDashboardData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [lastUpdate, setLastUpdate] = useState(new Date())
  const [resolvingAlerts, setResolvingAlerts] = useState(new Set())

  useEffect(() => {
    fetchDashboardData()
    // Atualizar a cada 30 segundos
    const interval = setInterval(() => {
      fetchDashboardData()
    }, 30000)
    return () => clearInterval(interval)
  }, [])

  const fetchDashboardData = async () => {
    try {
      const response = await api.get('/dashboard/data')
      setDashboardData(response.data)
      setLastUpdate(new Date())
      setError(null)
    } catch (err) {
      console.error('Erro ao buscar dados do dashboard:', err)
      setError('Erro ao carregar dados do dashboard')
    } finally {
      setLoading(false)
    }
  }

  const getTimeSinceUpdate = () => {
    const seconds = Math.floor((new Date() - lastUpdate) / 1000)
    if (seconds < 60) return `${seconds}s`
    return `${Math.floor(seconds / 60)} min`
  }

  const handleResolveAlert = async (alertId) => {
    if (resolvingAlerts.has(alertId)) return
    
    setResolvingAlerts(prev => new Set(prev).add(alertId))
    
    try {
      await api.patch(`/alerts/${alertId}/resolve`)
      
      // Atualizar o estado local imediatamente para feedback rápido
      setDashboardData(prev => ({
        ...prev,
        recent_alerts: prev.recent_alerts.map(alert =>
          alert.id === alertId ? { ...alert, is_resolved: true } : alert
        ),
        unresolved_alerts: Math.max(0, prev.unresolved_alerts - 1)
      }))
      
      // Recarregar dados completos do dashboard
      fetchDashboardData()
    } catch (err) {
      console.error('Erro ao resolver alerta:', err)
      alert('Erro ao resolver alerta. Tente novamente.')
    } finally {
      setResolvingAlerts(prev => {
        const next = new Set(prev)
        next.delete(alertId)
        return next
      })
    }
  }

  if (loading) {
    return (
      <div className="dashboard-page">
        <div className="dashboard-scroll">
          <div style={{ textAlign: 'center', padding: '4rem' }}>
            <p>Carregando dados do dashboard...</p>
          </div>
        </div>
      </div>
    )
  }

  if (error || !dashboardData) {
    return (
      <div className="dashboard-page">
        <div className="dashboard-scroll">
          <div style={{ textAlign: 'center', padding: '4rem' }}>
            <p style={{ color: '#ef4444' }}>{error || 'Erro ao carregar dados'}</p>
            <button onClick={fetchDashboardData} style={{ marginTop: '1rem', padding: '0.5rem 1rem' }}>
              Tentar novamente
            </button>
          </div>
        </div>
      </div>
    )
  }

  // Calcular métricas de conformidade baseado nos alertas
  const totalAlertsToday = dashboardData.total_alerts_today || 0
  const complianceRate = totalAlertsToday > 0 ? Math.max(0.5, 1 - (totalAlertsToday / 100)) : 0.95
  
  return (
    <div className="dashboard-page">
      <div className="dashboard-scroll">
        <header className="dashboard-header">
          <div>
            <h1>Dashboard</h1>
          </div>
          <div className="header-meta">
            <span>Atualizado há {getTimeSinceUpdate()}</span>
            <span className="status-dot online">Sistema operacional</span>
          </div>
        </header>

        <section className="dashboard-section">
          <div className="section-title">
            <h2>Visão Geral do Sistema</h2>
            <span>Monitoramento em tempo real</span>
          </div>

          <div className="alerts-grid">
            <div className="kpi-card">
              <span className="kpi-title">Câmeras Ativas</span>
              <strong>{dashboardData.active_cameras} / {dashboardData.total_cameras}</strong>
              <span className="kpi-subtitle">Câmeras monitorando</span>
            </div>
            <div className="kpi-card alerts-card">
              <span className="kpi-title">Alertas Hoje</span>
              <strong>{dashboardData.total_alerts_today}</strong>
              <span className="kpi-subtitle">Violações detectadas</span>
            </div>
            <div className="kpi-card alerts-card">
              <span className="kpi-title">Alertas Críticos</span>
              <strong>{dashboardData.critical_alerts_today}</strong>
              <span className="kpi-subtitle">Situações de alto risco</span>
            </div>
            <div className="kpi-card">
              <span className="kpi-title">Alertas Pendentes</span>
              <strong>{dashboardData.unresolved_alerts}</strong>
              <span className="kpi-subtitle">Aguardando resolução</span>
            </div>
          </div>
        </section>

        <section className="dashboard-section">
          <div className="section-title">
            <h2>Conformidade de EPIs</h2>
            <span>Monitoramento de EPIs obrigatórios em campo</span>
          </div>

          <div className="compliance-overview-grid">
            <div className="compliance-card compliance-card--gauge">
              <h3>Taxa de Conformidade</h3>
              <div className="gauge-wrapper">
                <Gauge value={complianceRate} label="Estimada" />
                <div className="metric-highlight">
                  <strong>{formatPercent(complianceRate)}</strong>
                  <span>Baseado em alertas</span>
                </div>
              </div>
            </div>

            <div className="chart-panel">
              <div className="panel-header">
                <h3>Faltas de EPI por Categoria</h3>
                <span>Eventos registrados hoje</span>
              </div>
              {dashboardData.epi_breakdown.length > 0 ? (
                <HorizontalBarChart data={dashboardData.epi_breakdown} />
              ) : (
                <div style={{ textAlign: 'center', padding: '2rem', color: '#6b7280' }}>
                  Nenhuma violação detectada hoje
                </div>
              )}
            </div>
          </div>
        </section>

        <section className="dashboard-section">
          <div className="section-title">
            <h2>Segurança e Alertas</h2>
            <span>Ocorrências detectadas pela IA</span>
          </div>

          <div className="alerts-grid">
            <div className="kpi-card alerts-card">
              <span className="kpi-title">Alertas acumulados</span>
              <strong>{dashboardData.total_alerts_today}</strong>
              <span className="kpi-subtitle">Desde o início do dia</span>
            </div>
            <div className="kpi-card alerts-card">
              <span className="kpi-title">Alertas críticos</span>
              <strong>{dashboardData.critical_alerts_today}</strong>
              <span className="kpi-subtitle">Situações de alto risco</span>
            </div>
            <div className="kpi-card alerts-card">
              <span className="kpi-title">Último alerta</span>
              <strong>{dashboardData.last_alert_minutes_ago !== null ? `${dashboardData.last_alert_minutes_ago} min` : 'N/A'}</strong>
              <span className="kpi-subtitle">Violação detectada</span>
            </div>
          </div>

          <div className="chart-panel chart-panel--wide">
            <div className="panel-header">
              <h3>Histórico de Alertas</h3>
              <span>Total x Críticos por hora (últimas 6 horas)</span>
            </div>
            <MultiMetricLineChart 
              data={dashboardData.alert_trend} 
              metrics={[
                { key: 'total', label: 'Alertas totais', color: '#f97316' },
                { key: 'critical', label: 'Críticos', color: '#ef4444' }
              ]} 
            />
          </div>

          {dashboardData.recent_alerts.length > 0 && (
            <div className="chart-panel chart-panel--wide">
              <div className="panel-header">
                <h3>Alertas Recentes</h3>
                <span>Últimas 10 ocorrências</span>
              </div>
              <div className="alerts-table">
                <table>
                  <thead>
                    <tr>
                      <th>Câmera</th>
                      <th>Descrição</th>
                      <th>Data/Hora</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {dashboardData.recent_alerts.map(alert => (
                      <tr key={alert.id}>
                        <td>{alert.camera_name}</td>
                        <td>{alert.description}</td>
                        <td>{new Date(alert.timestamp).toLocaleString('pt-BR')}</td>
                        <td>
                          {alert.is_resolved ? (
                            <span className="alert-status resolved">Resolvido</span>
                          ) : (
                            <button
                              className="alert-status pending clickable"
                              onClick={() => handleResolveAlert(alert.id)}
                              disabled={resolvingAlerts.has(alert.id)}
                            >
                              {resolvingAlerts.has(alert.id) ? 'Resolvendo...' : 'Pendente'}
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
