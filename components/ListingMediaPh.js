// Расми йўқ эълон учун вектор плитка (эмодзисиз).
import TypeIcon from './TypeIcon'
import ServiceTile from './ServiceGlyph'
import ProfessionIcon from './ProfessionIcon'
import { isGoods } from '@/lib/categories'

export default function ListingMediaPh({ listing, size = 64 }) {
  if (listing.type === 'service') return <span className="lph"><ServiceTile kind={listing.attrs?.kind} size={size} /></span>
  if (isGoods(listing.type) || listing.type === 'house') return <span className="lph"><TypeIcon type={listing.type} size={size} /></span>
  return (
    <span className={'lph prof' + (listing.type === 'employer' ? ' employer' : '')}>
      <span className="lph-prof" style={{ width: size, height: size }}><ProfessionIcon profession={listing.profession} size={Math.round(size * 0.5)} /></span>
    </span>
  )
}
