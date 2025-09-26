import React from 'react'
import '../styles/dashboard.css'

const complianceMetrics = {
  dailyComplianceRate: 0.82,
  realtimeComplianceRate: 0.79,
  avgTimeWithoutEpi: 17,
  complianceTrend: [
    { timestamp: '09:00', value: 0.74 },
    { timestamp: '09:30', value: 0.78 },
    { timestamp: '10:00', value: 0.81 },
    { timestamp: '10:30', value: 0.85 },
    { timestamp: '11:00', value: 0.83 },
    { timestamp: '11:30', value: 0.84 },
    { timestamp: '12:00', value: 0.82 }
  ],
  timeWithoutEpiStats: {
    min: 4,
    q1: 11,
    median: 17,
    q3: 24,
    max: 39
  },
  breakdown: [
    { label: 'Capacete', missing: 11 },
    { label: 'Colete', missing: 7 },
    { label: 'Luva', missing: 4 },
    { label: 'Óculos', missing: 3 }
  ],
  complianceVsNon: {
    compliant: 74,
    nonCompliant: 26
  }
}

const securityMetrics = {
  totalAlerts: 38,
  criticalAlerts: 6,
  lastAlertMinutesAgo: 12,
  alertTrend: [
    { timestamp: '08:00', total: 1, critical: 0 },
    { timestamp: '09:00', total: 3, critical: 1 },
    { timestamp: '10:00', total: 8, critical: 2 },
    { timestamp: '11:00', total: 12, critical: 3 },
    { timestamp: '12:00', total: 9, critical: 1 },
    { timestamp: '13:00', total: 5, critical: 1 }
  ]
}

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
  return (
    <div className="dashboard-page">
      <div className="dashboard-scroll">
        <header className="dashboard-header">
          <div>
            <h1>Painel de Monitoramento</h1>
            <p>KPIs em tempo real do desempenho da IA e conformidade de EPIs</p>
          </div>
          <div className="header-meta">
            <span>Atualizado há 30s</span>
            <span className="status-dot online">Sistema operacional</span>
          </div>
        </header>

        <section className="dashboard-section">
          <div className="section-title">
            <h2>Conformidade de EPIs</h2>
            <span>Monitoramento de EPIs obrigatórios em campo</span>
          </div>

          <div className="compliance-overview-grid">
            <div className="compliance-card compliance-card--gauge">
              <h3>Taxa de Conformidade (%)</h3>
              <div className="gauge-wrapper">
                <Gauge value={complianceMetrics.dailyComplianceRate} label="Média do turno" />
                <div className="metric-highlight">
                  <strong>{formatPercent(complianceMetrics.dailyComplianceRate)}</strong>
                  <span>Média das últimas 4h</span>
                </div>
              </div>
            </div>

            <div className="compliance-card compliance-card--gauge compliance-card--highlight">
              <h3>Taxa Atual de Conformidade</h3>
              <div className="gauge-wrapper gauge-wrapper--alert">
                <Gauge value={complianceMetrics.realtimeComplianceRate} label="Tempo real" />
                <div className="metric-highlight">
                  <strong>{formatPercent(complianceMetrics.realtimeComplianceRate)}</strong>
                  <span>Atualizado a cada minuto</span>
                </div>
              </div>
            </div>

            <div className="chart-panel">
              <div className="panel-header">
                <h3>Histórico de Conformidade</h3>
                <span>Últimas 3 horas</span>
              </div>
              <SingleMetricLineChart
                data={complianceMetrics.complianceTrend.map(item => ({ ...item, value: Math.round(item.value * 100) }))}
                color="#6366f1"
                valueFormatter={value => `${value}%`}
              />
            </div>
          </div>

          <div className="compliance-detail-grid">
            <div className="chart-panel">
              <div className="panel-header">
                <h3>Faltas de EPI por Categoria</h3>
                <span>Eventos registrados no turno</span>
              </div>
              <HorizontalBarChart data={complianceMetrics.breakdown} />
            </div>

            <div className="chart-panel">
              <div className="panel-header">
                <h3>Tempo sem EPI</h3>
                <span>Média e dispersão entre colaboradores</span>
              </div>
              <div className="metric-highlight metric-highlight--inline">
                <strong>{formatSeconds(complianceMetrics.avgTimeWithoutEpi)}</strong>
                <span>Tempo médio em não conformidade</span>
              </div>
              <BoxPlot stats={complianceMetrics.timeWithoutEpiStats} />
            </div>

            <div className="chart-panel">
              <div className="panel-header">
                <h3>Conformidade vs Não conformidade</h3>
                <span>Distribuição percentual</span>
              </div>
              <div className="pie-wrapper">
                <PieChart
                  compliant={complianceMetrics.complianceVsNon.compliant}
                  nonCompliant={complianceMetrics.complianceVsNon.nonCompliant}
                />
                <div className="pie-legend">
                  <div>
                    <span className="legend-dot" style={{ backgroundColor: '#22c55e' }} />
                    Conformes ({complianceMetrics.complianceVsNon.compliant})
                  </div>
                  <div>
                    <span className="legend-dot" style={{ backgroundColor: '#ef4444' }} />
                    Não conformes ({complianceMetrics.complianceVsNon.nonCompliant})
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="dashboard-section">
          <div className="section-title">
            <h2>Segurança e Alertas</h2>
            <span>Ocorrências detectadas pela IA nos últimos turnos</span>
          </div>

          <div className="alerts-grid">
            <div className="kpi-card alerts-card">
              <span className="kpi-title">Alertas acumulados</span>
              <strong>{securityMetrics.totalAlerts}</strong>
              <span className="kpi-subtitle">Desde o início do turno</span>
            </div>
            <div className="kpi-card alerts-card">
              <span className="kpi-title">Alertas críticos</span>
              <strong>{securityMetrics.criticalAlerts}</strong>
              <span className="kpi-subtitle">Situações de alto risco</span>
            </div>
            <div className="kpi-card alerts-card">
              <span className="kpi-title">Último alerta</span>
              <strong>{securityMetrics.lastAlertMinutesAgo} min</strong>
              <span className="kpi-subtitle">Sem conformidade detectada</span>
            </div>
          </div>

          <div className="chart-panel chart-panel--wide">
            <div className="panel-header">
              <h3>Histórico de Alertas</h3>
              <span>Total x Críticos por hora</span>
            </div>
            <MultiMetricLineChart data={securityMetrics.alertTrend} metrics={alertMetricsConfig} />
          </div>
        </section>
      </div>
    </div>
  )
}
