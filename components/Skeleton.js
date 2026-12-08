// Маълумот юкланаётганда кўринадиган «скелет» шакллари (ялтироқ тўлқин билан).
export default function Skeleton({ w = '100%', h = 14, r = 8, className = '', style }) {
  return <span className={('skel ' + className).trim()} style={{ width: w, height: h, borderRadius: r, ...style }} aria-hidden="true" />
}

export function CardSkeleton() {
  return (
    <div className="card skel-card" aria-hidden="true">
      <Skeleton h={170} r={0} className="skel-media" />
      <div className="skel-body">
        <Skeleton w="72%" h={18} />
        <Skeleton w="44%" h={14} />
        <Skeleton w="58%" h={22} r={10} />
        <div className="skel-row"><Skeleton h={40} r={12} /><Skeleton h={40} r={12} /></div>
      </div>
    </div>
  )
}

export function GridSkeleton({ count = 6 }) {
  return (
    <div className="grid" role="status" aria-busy="true" aria-live="polite">
      {Array.from({ length: count }, (_, i) => <CardSkeleton key={i} />)}
    </div>
  )
}

export function ShopSkeleton({ count = 4 }) {
  return (
    <div className="shop-grid" role="status" aria-busy="true">
      {Array.from({ length: count }, (_, i) => (
        <div className="shop-card tile skel-tile" key={i} aria-hidden="true">
          <Skeleton h={76} r={0} />
          <div className="skel-body"><Skeleton w="70%" h={16} /><Skeleton w="45%" h={12} /><Skeleton h={32} r={999} /></div>
        </div>
      ))}
    </div>
  )
}

export function StorefrontSkeleton() {
  return (
    <section className="section" role="status" aria-busy="true">
      <div className="storefront">
        <Skeleton h={150} r={0} />
        <div className="storefront-body">
          <Skeleton w={84} h={84} r={22} style={{ marginTop: -50 }} />
          <Skeleton w="50%" h={24} /><Skeleton w="35%" h={14} /><Skeleton w="80%" h={14} />
        </div>
      </div>
      <GridSkeleton count={3} />
    </section>
  )
}

export function ChatSkeleton({ bubbles }) {
  if (bubbles) {
    return (
      <div className="skel-chat" role="status" aria-busy="true">
        <Skeleton w="58%" h={38} r={16} />
        <Skeleton w="42%" h={38} r={16} className="right" />
        <Skeleton w="66%" h={52} r={16} />
        <Skeleton w="36%" h={38} r={16} className="right" />
      </div>
    )
  }
  return (
    <div className="skel-chat" role="status" aria-busy="true">
      {[0, 1, 2, 3].map((i) => (
        <div className="skel-thread" key={i}>
          <Skeleton w={44} h={44} r={22} />
          <div className="skel-body"><Skeleton w="55%" h={14} /><Skeleton w="80%" h={12} /></div>
        </div>
      ))}
    </div>
  )
}
