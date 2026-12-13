<template>
  <view class="address-tools">
    <view class="address-actions">
      <button class="address-action" :disabled="disabled || busy" @click="choose"><ManifestIcon id="map_location" />地图选址</button>
      <button v-if="autoLocateWhenFilled" class="address-action" :disabled="disabled || busy" @click="locate()">当前位置</button>
      <button v-if="isWeixinMiniProgram" class="address-action" :disabled="disabled || busy" @click="chooseAddressBook">微信收货地址</button>
    </view>
    <text class="address-hint">{{ locating ? '正在获取当前位置…' : '请核对地址并补充楼栋、单元及门牌号' }}</text>
    <text v-if="error" class="address-error" role="alert">{{ error }}</text>
    <view v-if="opened" class="address-overlay" @click.self="close">
      <view class="address-modal">
        <view class="address-modal-heading"><text>选择收货位置</text><button class="address-action" @click="close">取消</button></view>
        <view class="address-search"><input v-model="query" class="address-search-input" placeholder="搜索小区、学校或街道" maxlength="100" @confirm="search" /><button class="address-action" :disabled="searching || initializing" @click="search">搜索</button></view>
        <scroll-view v-if="suggestions.length" class="address-suggestions" :style="{ height: `${suggestions.length * 108}rpx` }" scroll-y>
          <view v-for="(place, index) in suggestions" :key="place.id || index" class="address-place" @click="selectSuggestion(place)"><text>{{ place.title || place.name }}</text><text class="address-hint">{{ place.address || place.addr }}</text></view>
        </scroll-view>
        <!-- #ifdef H5 -->
        <view :id="mapId" class="address-map"></view>
        <!-- #endif -->
        <scroll-view v-if="places.length && !suggestions.length" class="address-places" scroll-y>
          <view v-for="(place, index) in places" :key="place.id || index" class="address-place" @click="selectSuggestion(place)"><text>{{ place.title || place.name }}</text><text class="address-hint">{{ place.address || place.addr }}</text></view>
        </scroll-view>
        <text v-if="initializing" class="address-hint">正在定位附近位置…</text>
        <text v-else-if="searching" class="address-hint">正在加载位置…</text>
        <text v-if="error" class="address-error" role="alert">{{ error }}</text>
        <text class="address-selected">{{ selected || '搜索地址或在地图上点击选择位置' }}</text>
        <button class="address-confirm" :disabled="!selected || searching || disabled" @click="confirm">使用此地址</button>
      </view>
    </view>
  </view>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import ManifestIcon from '@/components/ManifestIcon.vue'
import { getUserLocationOnce } from '@/utils/location'
import { locationErrorMessage } from '@/utils/location-error.mjs'
import { searchPlaces, suggestPlaces } from '@/api/map'
import { getCurrentAddress, resolveLocationAddress } from '@/utils/location-address'
import { chooseMiniLocation, chooseMiniAddress, isLocationCancelled } from '@/utils/mini-location.js'
// #ifdef H5
import { wgs84ToGcj02, gcj02ToWgs84 } from '@/utils/map/coordinates.mjs'
import { createPreferredWebMap } from '@/utils/map/preferred-web-map.js'
import { searchMapPlaces } from '@/utils/map/map-place-search.js'
// #endif

const props = defineProps({ modelValue: { type: String, default: '' }, disabled: Boolean, autoLocate: Boolean, autoLocateWhenFilled: Boolean })
const emit = defineEmits(['update:modelValue', 'busy-change', 'select'])
const locating = ref(false), searching = ref(false), opened = ref(false)
const initializing = ref(false)
const query = ref(''), selected = ref(''), error = ref(''), places = ref([]), suggestions = ref([])
const selectedParts = ref({})
const busy = computed(() => locating.value || opened.value)
const isWeixinMiniProgram = computed(() => {
  try { return uni.getSystemInfoSync().uniPlatform === 'mp-weixin' } catch (_) { return false }
})
const mapId = `shop-address-map-${Math.random().toString(36).slice(2)}`
let map, mapAbort, marker, coords, selectedCoordinates = null, revision = 0, disposed = false
let mapLibrary
let autoLocateAttempted = false
let suggestionTimer = null, suggestionRevision = 0
watch(busy, value => emit('busy-change', value), { flush: 'sync' })
watch(() => props.disabled, value => { if (value) close() })
watch(query, value => {
  clearTimeout(suggestionTimer)
  const token = ++suggestionRevision
  suggestions.value = []
  const keyword = String(value || '').trim()
  if (!opened.value || keyword.length < 2) return
  suggestionTimer = setTimeout(async () => {
    let center
    let requestCenter
    // #ifdef H5
    const mapCenter = map?.getCenter()
    if (mapCenter) center = { latitude: mapCenter.lat, longitude: mapCenter.lng }
    if (center) requestCenter = wgs84ToGcj02(center.latitude, center.longitude)
    // #endif
    // #ifndef H5
    if (coords) center = { latitude: coords.latitude, longitude: coords.longitude }
    requestCenter = center
    // #endif
    try {
      const response = await suggestPlaces(keyword, { ...(requestCenter || {}), policy: 1 })
      if (token === suggestionRevision && opened.value && keyword === query.value.trim()) {
        let rows = Array.isArray(response?.data) ? response.data : []
        // #ifdef H5
        rows = rows.map(place => {
          const latitude = Number(place.location?.lat), longitude = Number(place.location?.lng)
          const point = gcj02ToWgs84(latitude, longitude)
          return point ? { ...place, mapLatitude: point.latitude, mapLongitude: point.longitude } : place
        })
        // #endif
        suggestions.value = rows
      }
    } catch (_) { /* 旧后端或建议服务不可用时，保留显式搜索入口。 */ }
  }, 400)
}, { flush: 'sync' })
const active = token => !disposed && !props.disabled && token === revision
const joinAddress = place => {
  const address = String(place?.address || place?.addr || '').trim()
  const name = String(place?.name || place?.title || '').trim()
  return address && name && !address.includes(name) ? `${address} ${name}` : address || name
}
function update(value) {
  const selection = value && typeof value === 'object' ? value : { address: value }
  const address = String(selection.address || '').trim()
  if (!address || address.length > 500 || /^[-+]?\d+(?:\.\d+)?\s*,\s*[-+]?\d+(?:\.\d+)?$/.test(address)) throw new Error('未能获取详细地址，请手动填写')
  if (!disposed && !props.disabled) {
    emit('update:modelValue', address)
    let coordinateSystem = 'gcj02'
    // #ifdef H5
    coordinateSystem = 'wgs84'
    // #endif
    emit('select', { address, parts: selection.parts || {}, latitude: selection.latitude, longitude: selection.longitude, accuracy: selection.accuracy, coordinateSystem,
      ...(selection.source === 'address-book' ? { source: 'address-book', recipientName: selection.recipientName, recipientPhone: selection.recipientPhone } : {}) })
  }
}
function showError(reason, stage) {
  error.value = locationErrorMessage(reason, stage)
}
function getCoords() {
  // #ifdef H5
  return getUserLocationOnce('wgs84', { interactive: true, includeAccuracy: true })
  // #endif
  // #ifndef H5
  return getUserLocationOnce('gcj02', { interactive: true, includeAccuracy: true })
  // #endif
}
const resolveAddress = resolveLocationAddress
async function locate(onlyIfEmpty = false) {
  if (props.disabled || busy.value) return
  const initialValue = props.modelValue.trim()
  const token = ++revision
  error.value = ''; locating.value = true
  try {
    const address = await getCurrentAddress()
    if (active(token) && (!onlyIfEmpty || !props.modelValue.trim() || (props.autoLocateWhenFilled && props.modelValue.trim() === initialValue))) update(address)
  } catch (reason) { if (active(token)) showError(reason) }
  finally { if (token === revision) locating.value = false }
}
watch(() => [props.autoLocate, props.disabled, props.autoLocateWhenFilled], () => {
  if (!props.autoLocate || props.disabled || busy.value || autoLocateAttempted || (props.modelValue.trim() && !props.autoLocateWhenFilled)) return
  autoLocateAttempted = true
  locate(true)
}, { immediate: true, flush: 'post' })

async function choose() {
  if (props.disabled || busy.value) return
  error.value = ''
  // #ifdef H5
  opened.value = true; selected.value = ''; selectedParts.value = {}; places.value = []; query.value = ''
  const token = ++revision
  initializing.value = true
  const nearbyLocation = getCoords().catch(() => null)
  try {
    await nextTick()
    if (!active(token) || !opened.value) return
    mapAbort?.abort(); mapAbort = new AbortController()
    const created = await createPreferredWebMap(mapId, { center: [35.86, 104.19], zoom: 5, signal: mapAbort.signal })
    if (!active(token) || !opened.value) { created.map.remove(); return }
    map = created.map
    mapLibrary = created.library
    map.on('click', event => pickPoint(event.latlng.lat, event.latlng.lng))
    const current = await nearbyLocation
    if (!active(token) || !opened.value) return
    initializing.value = false
    if (selected.value) {
      if (selectedCoordinates) showSuggestionOnMap(selectedCoordinates)
    } else if (current) {
      map.setView([current.latitude, current.longitude], 16)
      await pickPoint(current.latitude, current.longitude, current.accuracy)
    } else if (props.modelValue) {
      query.value = props.modelValue.slice(0, 100)
      await search(true)
    } else error.value = '未能获取当前位置，可搜索地址或在地图上选点'
  } catch (reason) { if (active(token)) { initializing.value = false; showError(reason) } }
  return
  // #endif
  // #ifndef H5
  const platform = uni.getSystemInfoSync().uniPlatform
  if (platform === 'app' || platform === 'app-plus') {
    opened.value = true; selected.value = ''; selectedParts.value = {}; places.value = []; query.value = ''; coords = null
    await search()
    return
  }
  const token = ++revision
  locating.value = true
  try {
    if (platform === 'mp-weixin') {
      const result = await chooseMiniLocation({ isCurrent: () => active(token) })
      if (active(token)) update({ ...result, address: joinAddress(result), parts: {} })
      return
    }
    if (typeof uni.chooseLocation !== 'function') throw new Error('当前环境不支持地图选址')
    const current = await getCoords().catch(() => null)
    if (!active(token)) return
    const result = await new Promise((resolve, reject) => uni.chooseLocation({ ...(current || {}), success: resolve, fail: reject }))
    if (active(token)) update({ address: joinAddress(result), parts: result.address_component || {}, latitude: result.latitude, longitude: result.longitude })
  } catch (reason) { if (active(token) && !isLocationCancelled(reason)) showError(reason) }
  finally { if (token === revision) locating.value = false }
  // #endif
}

async function chooseAddressBook() {
  if (!isWeixinMiniProgram.value || props.disabled || busy.value) return
  const token = ++revision
  locating.value = true
  error.value = ''
  try {
    const result = await chooseMiniAddress({ isCurrent: () => active(token) })
    if (active(token)) update({ ...result, source: 'address-book' })
  } catch (reason) { if (active(token) && !isLocationCancelled(reason)) showError(reason) }
  finally { if (token === revision) locating.value = false }
}
// #ifdef H5
function placeMarker(latitude, longitude) {
  if (marker) marker.remove()
  marker = mapLibrary.marker([latitude, longitude], { draggable: true }).addTo(map)
  marker.on('dragend', () => { const point = marker.getLatLng(); pickPoint(point.lat, point.lng) })
}
function showSuggestionOnMap({ latitude, longitude }) {
  if (!map) return
  map.setView([latitude, longitude], 16)
  placeMarker(latitude, longitude)
}
async function pickPoint(latitude, longitude, accuracy) {
  const token = ++revision
  initializing.value = false
  selected.value = ''; selectedParts.value = {}; places.value = []; error.value = ''; searching.value = true
  placeMarker(latitude, longitude)
  try {
    const result = await resolveAddress(latitude, longitude, accuracy, { includePois: true })
    if (active(token)) {
      selected.value = result.address; selectedParts.value = result.parts; selectedCoordinates = { latitude, longitude, accuracy }
      places.value = result.places || []
    }
  }
  catch (reason) { if (active(token)) showError(reason) }
  finally { if (token === revision) searching.value = false }
}
// #endif
async function search(prefill = false) {
  if (props.disabled || !opened.value || searching.value || initializing.value) return
  clearTimeout(suggestionTimer); ++suggestionRevision; suggestions.value = []
  const token = ++revision
  const keyword = query.value.trim()
  // #ifdef H5
  if (!keyword) return
  // #endif
  initializing.value = false
  searching.value = true; selected.value = ''; selectedParts.value = {}; places.value = []; error.value = ''
  let stage = 'location'
  try {
    // #ifdef H5
    stage = 'places'
    const center = map?.getCenter()
    const results = await searchMapPlaces(keyword, { latitude: center?.lat ?? 35.86, longitude: center?.lng ?? 104.19, limit: 1 })
    if (!active(token)) return
    if (!results?.length) { error.value = '未找到该地址，请换个关键词'; return }
    const place = results[0]
    if (map) { map.setView([place.latitude, place.longitude], 16); placeMarker(place.latitude, place.longitude) }
    selectedCoordinates = { latitude: place.latitude, longitude: place.longitude }
    selected.value = joinAddress(place)
    selectedParts.value = place.parts || {}
    if (prefill === true) {
      const result = await resolveAddress(place.latitude, place.longitude, undefined, { includePois: true }).catch(() => null)
      if (active(token)) places.value = result?.places || []
    }
    // #endif
    // #ifndef H5
    const current = coords || await getCoords()
    if (!active(token)) return
    coords = current
    stage = 'places'
    if (!keyword) {
      const result = await resolveAddress(current.latitude, current.longitude, current.accuracy, { includePois: true })
      if (!active(token)) return
      places.value = result.places || []
      selected.value = result.address
      selectedParts.value = result.parts
      selectedCoordinates = current
      if (!places.value.length && !selected.value) error.value = '可搜索地点或手动填写地址'
      return
    }
    const response = await searchPlaces(keyword, current.latitude, current.longitude, 2000)
    if (!active(token)) return
    places.value = Array.isArray(response?.data) ? response.data : []
    if (!places.value.length) error.value = '附近没有找到地点，请换个关键词或手动填写'
    // #endif
  } catch (reason) { if (active(token)) showError(reason, stage) }
  finally { if (token === revision) searching.value = false }
}
function selectSuggestion(place) {
  clearTimeout(suggestionTimer)
  ++suggestionRevision
  suggestions.value = []
  if (!initializing.value) ++revision
  searching.value = false
  error.value = ''
  selectPlace(place)
  // #ifdef H5
  if (!initializing.value && selectedCoordinates) showSuggestionOnMap(selectedCoordinates)
  // #endif
}
function selectPlace(place) {
  selected.value = joinAddress(place)
  selectedParts.value = place.ad_info || { province: place.province, city: place.city, district: place.district }
  const location = place.location || {}
  const latitude = Number(place.mapLatitude ?? location.lat ?? location.latitude ?? place.latitude)
  const longitude = Number(place.mapLongitude ?? location.lng ?? location.longitude ?? place.longitude)
  selectedCoordinates = Number.isFinite(latitude) && Number.isFinite(longitude) ? { latitude, longitude } : null
}
function confirm() {
  if (props.disabled || searching.value) return
  try { update({ address: selected.value, parts: selectedParts.value, ...(selectedCoordinates || {}) }); close() } catch (reason) { showError(reason) }
}
function close() {
  clearTimeout(suggestionTimer); ++suggestionRevision; suggestions.value = []
  mapAbort?.abort(); mapAbort = null
  ++revision; opened.value = false; searching.value = false; locating.value = false; initializing.value = false
  if (map) map.remove()
  map = null; mapLibrary = null; marker = null; coords = null; selectedCoordinates = null
}
onBeforeUnmount(() => { disposed = true; close() })
</script>

<style scoped>
.address-tools { width: 100%; padding-top: 18rpx; }
.address-actions, .address-modal-heading, .address-search { display: flex; align-items: center; gap: 16rpx; }
.address-action { display: inline-flex; align-items: center; justify-content: center; gap: 8rpx; margin: 0; padding: 12rpx 18rpx; line-height: 1.4; font-size: 24rpx; color: var(--shop-green); background: var(--shop-soft); border-radius: 14rpx; flex-shrink: 0; }
.address-action::after, .address-confirm::after { border: 0; }
.address-action[disabled], .address-confirm[disabled] { opacity: .5; }
.address-hint, .address-error { display: block; margin-top: 12rpx; font-size: 23rpx; line-height: 1.6; color: var(--shop-muted); }
.address-error { color: #df6147; }
.address-overlay { position: fixed; inset: 0; z-index: 10000; padding: 24rpx; box-sizing: border-box; display: flex; align-items: center; justify-content: center; background: rgba(0,0,0,.5); }
.address-modal { width: 100%; max-width: 680px; max-height: 85vh; padding: 24rpx; box-sizing: border-box; overflow-y: auto; border-radius: 24rpx; background: var(--shop-card); color: var(--shop-text); }
.address-modal-heading { justify-content: space-between; font-size: 30rpx; font-weight: 600; }
.address-search { margin: 20rpx 0; }
.address-search-input { flex: 1; min-width: 0; height: 80rpx; min-height: 80rpx; box-sizing: border-box; padding: 0 20rpx; line-height: 80rpx; border: 1rpx solid var(--shop-line); border-radius: 12rpx; font-size: 26rpx; color: var(--shop-text); }
.address-search .address-action { height: 80rpx; min-height: 80rpx; box-sizing: border-box; padding: 0 20rpx; }
.address-map { height: 36vh; min-height: 220px; isolation: isolate; background: var(--shop-soft); border-radius: 12rpx; }
.address-selected { display: block; margin: 20rpx 0; font-size: 26rpx; line-height: 1.6; overflow-wrap: anywhere; }
.address-confirm { margin: 0; padding: 18rpx; line-height: 1.5; font-size: 28rpx; color: #fff; background: var(--shop-green); border-radius: 16rpx; }
.address-places { height: 32vh; }
.address-map + .address-places { height: 19vh; }
.address-place { padding: 20rpx 0; border-bottom: 1rpx solid var(--shop-line); font-size: 26rpx; }
.address-suggestions { max-height: 24vh; margin-bottom: 16rpx; }
</style>
