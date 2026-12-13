import { getUserLocationOnce } from '@/utils/location'
import { reverseGeocoder } from '@/api/map'
import { wgs84ToGcj02 } from '@/utils/map/coordinates.mjs'
// #ifdef H5
import { gcj02ToWgs84 } from '@/utils/map/coordinates.mjs'
// #endif

function addressSelection(response, latitude, longitude, accuracy, includePois, toMapPoint) {
  const result = response?.data?.result || response?.data
  const address = result?.address || result?.formatted_addresses?.recommend || ''
  const selection = { address, parts: result?.address_component || {}, latitude, longitude, accuracy }
  if (!includePois) return selection

  const pois = Array.isArray(result?.pois) ? result.pois : []
  selection.places = pois.flatMap(place => {
    const lat = Number(place?.location?.lat ?? NaN), lng = Number(place?.location?.lng ?? NaN)
    if (!String(place?.title || place?.name || '').trim() || !Number.isFinite(lat) || !Number.isFinite(lng) ||
      Math.abs(lat) > 90 || Math.abs(lng) > 180) return []
    const point = toMapPoint ? toMapPoint(lat, lng) : { latitude: lat, longitude: lng }
    return point ? [{ ...place, mapLatitude: point.latitude, mapLongitude: point.longitude }] : []
  })
  return selection
}

export async function resolveLocationAddress(latitude, longitude, accuracy, { includePois = false } = {}) {
  const options = includePois ? { includePois: true, silent: true } : undefined
  try {
    // #ifdef H5
    try {
      const point = wgs84ToGcj02(latitude, longitude)
      const response = await reverseGeocoder(point.latitude, point.longitude, options)
      const selection = addressSelection(response, latitude, longitude, accuracy, includePois, gcj02ToWgs84)
      if ((response?.code != null && response.code !== 0) ||
        (!String(selection.address).trim() && !selection.places?.length)) throw new Error('地址解析暂不可用')
      return selection
    } catch (_) { /* The alternate geocoder also receives WGS84, never GCJ02. */ }
    const data = await new Promise((resolve, reject) => uni.request({
      url: `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}&zoom=18&addressdetails=1&accept-language=zh`,
      timeout: 10000,
      success: response => response.statusCode === 200 ? resolve(response.data) : reject(new Error('地址服务暂不可用')),
      fail: reject
    }))
    return { address: data?.display_name || '', parts: data?.address || {}, latitude, longitude, accuracy }
    // #endif
    // #ifndef H5
    const response = await reverseGeocoder(latitude, longitude, options)
    if (includePois && response?.code != null && response.code !== 0) throw new Error('地址解析暂不可用')
    return addressSelection(response, latitude, longitude, accuracy, includePois)
    // #endif
  } catch (cause) {
    throw Object.assign(new Error('地址解析失败，请稍后重试或手动选择地址'), { locationStage: 'address', cause })
  }
}

export async function getCurrentAddress() {
  let coordType = 'gcj02'
  // #ifdef H5
  coordType = 'wgs84'
  // #endif
  const location = await getUserLocationOnce(coordType, { interactive: true, includeAccuracy: true })
  const selection = await resolveLocationAddress(location.latitude, location.longitude, location.accuracy)
  selection.address = String(selection.address || '').trim()
  if (!selection.address || selection.address.length > 500 || /^[-+]?\d+(?:\.\d+)?\s*,\s*[-+]?\d+(?:\.\d+)?$/.test(selection.address)) {
    throw Object.assign(new Error('未能获取详细地址，请手动填写'), { locationStage: 'address' })
  }
  return selection
}
