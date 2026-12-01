'use client'

function StarPath({ fill = 'currentColor' }) {
  return (
    <svg viewBox="0 0 24 24" width="100%" height="100%" fill={fill} aria-hidden="true">
      <path d="M12 2.5l2.9 5.9 6.5.95-4.7 4.58 1.11 6.47L12 17.9l-5.81 3.05 1.11-6.47-4.7-4.58 6.5-.95z" />
    </svg>
  )
}

export function StarsDisplay({ value = 0, size = 16 }) {
  const pct = Math.max(0, Math.min(100, (value / 5) * 100))
  return (
    <span className="stars" style={{ '--star-size': size + 'px' }} aria-label={value + ' / 5'}>
      <span className="stars-bg">
        {[0, 1, 2, 3, 4].map((i) => <span className="star" key={i}><StarPath /></span>)}
      </span>
      <span className="stars-fg" style={{ width: pct + '%' }}>
        {[0, 1, 2, 3, 4].map((i) => <span className="star" key={i}><StarPath /></span>)}
      </span>
    </span>
  )
}

export function StarsInput({ value = 0, onChange, size = 34 }) {
  return (
    <span className="stars-input" style={{ '--star-size': size + 'px' }}>
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          type="button"
          key={n}
          className={'star-btn' + (n <= value ? ' on' : '')}
          onClick={() => onChange(n)}
          aria-label={n + ' yulduz'}
        >
          <StarPath fill={n <= value ? '#f59e0b' : '#d7dbe3'} />
        </button>
      ))}
    </span>
  )
}
