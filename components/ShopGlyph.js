// Дўкон соҳаси иконкаси — эмодзи ўрнида, currentColor билан чизилади.
import { shopPath } from '@/lib/shopCategoryPaths'

export default function ShopGlyph({ category, size = 18, strokeWidth = 1.8 }) {
  return (
    <svg className="ic" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={shopPath(category)} />
    </svg>
  )
}
