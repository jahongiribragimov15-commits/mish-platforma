// Supabase жадвали (snake_case) → локал кўриниш (camelCase).
// Оддий эълон 90 кун фаол, кейин архивга ўтади (ўчирилмайди). Қоида базада: supabase_v1_5.sql.
export const EXPIRE_DAYS = 90
const DAY = 86400000

// Эълоннинг муддати: тасдиқланган дўконники муддатсиз (expiresAt = null).
export function expiryOf(l, now = Date.now()) {
  if (l.expiresAt === null) return { unlimited: true, daysLeft: 0, expired: false }
  const daysLeft = Math.max(0, Math.ceil(((l.expiresAt || 0) - now) / DAY))
  return { unlimited: false, daysLeft, expired: daysLeft <= 0 }
}

export function fromRow(r) {
  const created = r.created_at ? new Date(r.created_at).getTime() : Date.now()
  return {
    id: r.id,
    shopId: r.shop_id || '',
    shop: r.shop || null,
    type: r.type,
    urgent: !!r.urgent,
    verified: !!r.verified,
    hidden: !!r.hidden,
    name: r.name,
    phone: r.phone,
    telegram: r.telegram || '',
    profession: r.profession || '',
    region: r.region || '',
    district: r.district || '',
    rentType: r.rent_type || '',
    salaryUnit: r.salary_unit || 'daily',
    rooms: r.rooms || 0,
    area: r.area || 0,
    floor: r.floor || '',
    price: r.price || 0,
    priceMax: Number(r.price_max) || 0,
    currency: r.currency || "so'm",
    unit: r.unit || '',
    desc: r.description || '',
    attrs: r.attrs || {},
    images: (r.images || []).filter((x) => !String(x).includes('api.telegram.org')),
    ownerKey: r.owner_key || (r.owner_auth_id ? 'sb_' + r.owner_auth_id : ''),
    voiceUrl: r.voice_url || '',
    voiceSeconds: r.voice_seconds || 0,
    urgentExpiresAt: r.urgent_expires_at ? new Date(r.urgent_expires_at).getTime() : 0,
    topUntil: r.top_until ? new Date(r.top_until).getTime() : 0,
    likes: Number(r.likes_count) || 0,
    // Авто савдо майдонлари
    carBrand: r.car_brand || '',
    carModel: r.car_model || '',
    carYear: r.car_year || '',
    carMileage: r.car_mileage ?? '',
    carFuel: r.car_fuel || '',
    carTransmission: r.car_transmission || '',
    // Харита координаталари
    latitude: r.latitude != null ? Number(r.latitude) : null,
    longitude: r.longitude != null ? Number(r.longitude) : null,
    landmark: String(r.attrs?.landmark || ''),
    createdAt: created,
    expiresAt: r.expires_at ? new Date(r.expires_at).getTime() : r.expires_at === null ? null : created + EXPIRE_DAYS * DAY,
    ownerAuthId: r.owner_auth_id || '',
  }
}
