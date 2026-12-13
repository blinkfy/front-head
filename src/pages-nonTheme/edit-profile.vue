<template>
  <view :class="['edit-profile-container', { 'dark-theme': isDarkTheme }]">
    <!-- #ifdef MP-WEIXIN -->
    <canvas type="2d" id="upload-image-canvas" style="position:fixed;left:-9999px;top:0;width:1px;height:1px;pointer-events:none;" />
    <!-- #endif -->
    <!-- 隐藏的 Canvas 用于头像处理 -->
    <canvas id="avatar-canvas" canvas-id="avatar-canvas" class="avatar-canvas"></canvas>

    <!-- 背景 -->
    <view class="bg-effects">
      <view class="bg-gradient"></view>
    </view>

    <!-- 返回按钮 -->
    <view class="back-btn" @click="goBack">
      <ManifestIcon id="back" :scale="1" />
    </view>

    <!-- 头部 -->
    <view class="edit-header">
      <view class="header-content">
        <view class="header-title"><ManifestIcon id="edit_profile" size="48rpx" /><text>编辑个人资料</text></view>
      </view>
    </view>

    <!-- 内容 -->
    <view class="edit-content">
    <!-- #ifdef MP-WEIXIN -->
    <form class="edit-form" @submit="onFormSubmit">
    <!-- #endif -->
      <!-- 头像编辑 -->
      <view class="avatar-section">
        <view class="section-label">头像</view>
        <!-- #ifdef MP-WEIXIN -->
        <button class="avatar-trigger" :open-type="supportsAvatar ? 'chooseAvatar' : ''" hover-class="avatar-trigger-hover" @chooseavatar="onChooseAvatar" @click="onAvatarTriggerClick">
          <view class="avatar-wrapper">
            <image :src="avatarPreview" class="avatar-image" mode="aspectFill"></image>
            <view class="avatar-overlay">
              <ManifestIcon class="overlay-icon" id="camera_scan" />
              <text class="overlay-text">更换头像</text>
            </view>
          </view>
        </button>
        <!-- #endif -->
        <!-- #ifndef MP-WEIXIN -->
        <view class="avatar-wrapper" @click="uploadAvatar">
          <image :src="avatarPreview" class="avatar-image" mode="aspectFill"></image>
          <view class="avatar-overlay">
            <ManifestIcon class="overlay-icon" id="camera_scan" />
            <text class="overlay-text">更换头像</text>
          </view>
        </view>
        <!-- #endif -->
      </view>

      <!-- 表单区域 -->
      <view class="form-section">
        <view class="profile-identity-entry" role="button" @click="openIdentity">
          <view><text class="label-text">实名认证</text><text class="profile-identity-hint">{{ identityInfo.verified ? '已通过 · ' + identityInfo.maskedName : '完成本人身份核验，可申请成为回收员' }}</text></view>
          <text class="profile-identity-action">{{ identityInfo.verified ? '查看 ›' : '去认证 ›' }}</text>
        </view>
        <!-- 用户名 -->
        <view class="form-group">
          <view class="form-label">
            <text class="label-text">用户名</text>
            <text class="label-required">*</text>
          </view>
          <input 
            v-model="formData.username" 
            type="text" 
            placeholder="请输入用户名"
            maxlength="20"
            class="form-input"
            @input="onUsernameInput"
          />
          <view class="input-hint">{{ formData.username?.length || 0 }}/20</view>
        </view>

        <!-- 昵称 -->
        <view class="form-group">
          <view class="form-label"><text class="label-text">昵称</text></view>
          <input v-model="formData.nickname" :type="supportsNickname ? 'nickname' : 'text'" name="nickname" placeholder="填写展示昵称" maxlength="32" class="form-input" />
          <view class="input-hint">昵称用于展示，不改变登录用户名；最多32个字符</view>
        </view>

        <!-- 个人简介 -->
        <view class="form-group">
          <view class="form-label">
            <text class="label-text">个人简介</text>
          </view>
          <textarea 
            v-model="formData.bio" 
            placeholder="请输入个人简介，介绍一下自己吧"
            maxlength="100"
            class="form-textarea"/>
          <view class="input-hint">{{ formData.bio?.length || 0 }}/100</view>
        </view>
      </view>

      <view class="form-section address-section">
        <view class="form-section-title">编辑收货地址</view>
        <!-- 联系电话 -->
        <view class="form-group">
          <view class="form-label">
            <text class="label-text">{{ formData.phoneVerified ? '已验证手机号' : '联系电话' }}</text>
          </view>
          <input 
            v-model="formData.phone" 
            type="tel" 
            :placeholder="formData.phoneVerified ? '已验证手机号不可在此修改' : '请输入手机号码'"
            maxlength="11"
            class="form-input"
            :disabled="formData.phoneVerified"
          />
          <view v-if="formData.phoneVerified" class="input-hint">已验证手机号用于账号安全，请在账号与安全中查看绑定状态</view>
        </view>

        <!-- 邮箱 -->
        <view class="form-group">
          <view class="form-label">
            <text class="label-text">邮箱</text>
          </view>
          <input 
            v-model="formData.email" 
            type="email" 
            placeholder="请输入邮箱地址"
            maxlength="40"
            class="form-input"
          />
        </view>

        <!-- 收货地址 -->
        <view class="form-group">
          <view class="form-label">
            <text class="label-text">收货地址</text>
          </view>
          <view class="location-wrapper">
            <input
              v-model="formData.location"
              maxlength="500"
              type="text"
              placeholder="点击定位或直接输入地址"
              class="form-input location-field"
              @input="onLocationInput"
            />
            <view class="location-action" @click="selectLocation">
              <ManifestIcon id="map_location" />
            </view>
          </view>
          <view v-if="autoLocationHint" class="input-hint">{{ autoLocationHint }}</view>
        </view>
      </view>

      <!-- 操作按钮 -->
      <view class="form-section">
        <view class="form-group">
          <view class="form-label">
            <text class="label-text">所属社区</text>
          </view>
          <view class="community-grid">
            <picker class="picker-cell" mode="selector" :range="provinceOptions" range-key="name" :value="provinceIndex" @change="onProvinceChange">
              <view class="form-input picker-field">{{ selectedProvinceName || '请选择省份' }}</view>
            </picker>
            <picker class="picker-cell" mode="selector" :disabled="!cityOptions.length" :range="cityOptions" range-key="name" :value="cityIndex" @change="onCityChange">
              <view class="form-input picker-field">{{ selectedCityName || '请选择城市' }}</view>
            </picker>
            <picker class="picker-cell" mode="selector" :disabled="!districtOptions.length" :range="districtOptions" range-key="name" :value="districtIndex" @change="onDistrictChange">
              <view class="form-input picker-field">{{ selectedDistrictName || '请选择区县' }}</view>
            </picker>
            <picker class="picker-cell" mode="selector" :disabled="!communityOptions.length" :range="communityOptions" range-key="name" :value="communityIndex" @change="onCommunityChange">
              <view class="form-input picker-field">{{ selectedCommunityName || (communityOptions.length ? '请选择社区' : '暂无可选社区') }}</view>
            </picker>
          </view>
          <view v-if="communityPrefilled" class="input-hint">已根据地址预选社区，请核对后保存。</view>
          <view v-if="communityLoadFailed" class="input-hint">社区列表暂不可用，省市区仍可浏览，保存时保留原所属社区。</view>
          <view v-else-if="communitySelectionActive && !communityOptions.length" class="input-hint">该地区暂无已维护的社区，保存时保留原所属社区。</view>
        </view>
      </view>

      <view class="action-buttons">
        <view class="btn-cancel" @click="goBack">取消</view>
        <!-- #ifdef MP-WEIXIN -->
        <button class="btn-save" form-type="submit" :disabled="isSaving">
          <text>{{ isSaving ? '保存中...' : '保存修改' }}</text>
        </button>
        <!-- #endif -->
        <!-- #ifndef MP-WEIXIN -->
        <view class="btn-save" @click="saveProfile" :class="{ loading: isSaving }">
          <text v-if="!isSaving">保存修改</text>
          <text v-else>保存中...</text>
        </view>
        <!-- #endif -->
      </view>
    <!-- #ifdef MP-WEIXIN -->
    </form>
    <!-- #endif -->
    </view>

    <!-- H5 地图选点弹窗 -->
    <view v-if="showMapPicker" class="map-picker-overlay" @click.self="closeMapPicker">
      <view class="map-picker-modal">
        <view class="map-picker-header">
          <text class="map-picker-title">选择位置</text>
          <ManifestIcon class="map-picker-close" id="close" @click="closeMapPicker" />
        </view>
        <view class="map-picker-search">
          <input
            v-model="mapSearchQuery"
            type="text"
            placeholder="搜索地址..."
            class="map-search-input"
            @confirm="searchAddress"
          />
          <view class="map-search-btn" @click="searchAddress"><ManifestIcon id="search" /> 搜索</view>
        </view>
        <view class="map-picker-body">
          <view id="map-container" class="map-container"></view>
          <!-- 中心标记 -->
          <view class="map-center-marker">📍</view>
        </view>
        <scroll-view v-if="mapNearbyPlaces.length" class="map-nearby-places" scroll-y>
          <view v-for="(place, index) in mapNearbyPlaces" :key="place.id || index" class="nearby-item" @click="selectMapNearbyPlace(place)">
            <text class="nearby-name">{{ place.title || place.name }}</text>
            <text class="nearby-addr">{{ place.address || place.addr }}</text>
          </view>
        </scroll-view>
        <view class="map-picker-footer">
          <view class="map-selected-addr">
            <text class="map-addr-label">已选：</text>
            <text class="map-addr-text">{{ mapSelectedAddress || '请在地图上点击选择位置' }}</text>
          </view>
          <view class="map-picker-actions">
            <view class="map-btn map-btn-cancel" @click="closeMapPicker">取消</view>
            <view class="map-btn map-btn-confirm" @click="confirmMapLocation">确认</view>
          </view>
        </view>
      </view>
    </view>

    <!-- App 附近地点弹窗 -->
    <view v-if="showNearbyPicker" class="nearby-picker-overlay" @click.self="closeNearbyPicker">
      <view class="nearby-picker-modal">
        <view class="nearby-picker-header">
          <text class="nearby-picker-title">选择附近地点</text>
          <ManifestIcon class="nearby-picker-close" id="close" @click="closeNearbyPicker" />
        </view>
        <view class="nearby-picker-search">
          <input
            v-model="nearbySearchQuery"
            type="text"
            placeholder="搜索小区/学校/写字楼..."
            class="nearby-search-input"
            @confirm="onNearbySearch"
          />
          <view class="nearby-search-btn" @click="onNearbySearch"><ManifestIcon id="search" /> 搜索</view>
        </view>
        <view class="nearby-picker-body">
          <view v-if="nearbyLoading" class="nearby-loading">正在加载附近地点...</view>
          <view v-else-if="nearbyError" class="nearby-error">{{ nearbyError }}</view>
          <scroll-view v-else class="nearby-list" scroll-y>
            <view
              v-for="(item, idx) in nearbyResults"
              :key="`${item.id || item.uid || idx}`"
              class="nearby-item"
              @click="selectNearbyPlace(item)"
            >
              <text class="nearby-name">{{ item.title || item.name || '未命名地点' }}</text>
              <text class="nearby-addr">{{ item.address || item.addr || '' }}</text>
            </view>
          </scroll-view>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup>
import { chooseAppImage } from '@/utils/image-picker.js'
import { ref, reactive, computed, watch, nextTick, onMounted, onBeforeUnmount } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { identityStatus } from '@/pages-nonTheme/api/identity.js'
import * as userApi from '@/api/user.js'
import { getCommunityTree } from '@/pages-nonTheme/api/community.js'
import { buildCommunityRegionTree, findCommunityByAddress } from './utils/community-regions.js'
import { compressImageToBase64, getAvatarUrl, validateAvatarSize } from '@/utils/avatar-handler.js'
import { getManifestIconPath } from '@/utils/manifest-icons.js'
import { baseUrl } from '@/api/settings.js'
import { searchPlaces } from '@/api/map.js'
import ManifestIcon from '@/components/ManifestIcon.vue'
import { nicknameError } from '@/utils/account/wechat-profile.mjs'
import { getCurrentAddress, resolveLocationAddress } from '@/utils/location-address.js'
import { getUserLocationOnce } from '@/utils/location.js'
// #ifndef H5
import { wgs84ToGcj02 } from '@/utils/map/coordinates.mjs'
// #endif
import { chooseMiniLocation, isLocationCancelled } from '@/utils/mini-location.js'
import { splitShopAddress, composeShopAddress } from './utils/shop-address.js'
// #ifdef H5
import { createPreferredWebMap } from '@/utils/map/preferred-web-map.js'
import { searchMapPlaces } from '@/utils/map/map-place-search.js'
// #endif

const isDarkTheme = ref(false)
const identityInfo = ref({})
function openIdentity() { uni.navigateTo({ url: '/pages-nonTheme/identity-verification' }) }
onShow(async () => {
  try { identityInfo.value = await identityStatus() } catch { identityInfo.value = {} }
})
const userInfo = ref({})
const isSaving = ref(false)
const isLoading = ref(false)
const locationEdited = ref(false)
const autoLocationHint = ref('')
let autoLocationCancelled = false
let pageUnmounted = false
const communityTree = ref([])
const communityLoadFailed = ref(false)
const provinceOptions = ref([])
const cityOptions = ref([])
const districtOptions = ref([])
const communityOptions = ref([])
const provinceIndex = ref(0)
const cityIndex = ref(0)
const districtIndex = ref(0)
const communityIndex = ref(0)
const selectedProvinceName = ref('')
const selectedCityName = ref('')
const selectedDistrictName = ref('')
const selectedCommunityName = ref('')
const communitySelectionActive = ref(false)
const communityEdited = ref(false)
const communityPrefilled = ref(false)
let locatedCommunityAddress = null

const supportsAvatar = typeof uni.canIUse === 'function' && uni.canIUse('button.open-type.chooseAvatar')
const supportsNickname = typeof uni.canIUse === 'function' && uni.canIUse('input.type.nickname')

// H5 地图选点
const showMapPicker = ref(false)
const mapSearchQuery = ref('')
const mapSelectedAddress = ref('')
const mapNearbyPlaces = ref([])
const mapSelectedLat = ref(null)
const mapSelectedLng = ref(null)
let mapInstance = null
let mapAbort = null
let mapMarker = null
let mapLibrary = null
let mapRevision = 0
let mapSelectionRevision = 0

// App 附近地点选择
const showNearbyPicker = ref(false)
const nearbySearchQuery = ref('')
const nearbyResults = ref([])
const nearbyLoading = ref(false)
const nearbyError = ref('')
let nearbyLocation = null
let nearbyRevision = 0

const formData = reactive({
  username: '',
  nickname: '',
  avatar: '',
  bio: '',
  phone: '',
  phoneVerified: false,
  email: '',
  location: '',
  provinceCode: '',
  cityCode: '',
  districtCode: '',
  communityCode: ''
})

function extractData(res) {
  return res && Object.prototype.hasOwnProperty.call(res, 'data') ? res.data : res
}

function syncSelectedCommunity() {
  const province = provinceOptions.value[provinceIndex.value] || null
  const city = cityOptions.value[cityIndex.value] || null
  const district = districtOptions.value[districtIndex.value] || null
  const community = communityOptions.value[communityIndex.value] || null
  if (!communitySelectionActive.value) {
    formData.provinceCode = ''
    formData.cityCode = ''
    formData.districtCode = ''
    formData.communityCode = ''
    selectedProvinceName.value = ''
    selectedCityName.value = ''
    selectedDistrictName.value = ''
    selectedCommunityName.value = ''
    return
  }
  formData.provinceCode = province ? province.code : ''
  formData.cityCode = city ? city.code : ''
  formData.districtCode = district ? district.code : ''
  formData.communityCode = community ? community.code : ''
  selectedProvinceName.value = province ? province.name : ''
  selectedCityName.value = city ? city.name : ''
  selectedDistrictName.value = district ? district.name : ''
  selectedCommunityName.value = community ? community.name : ''
}

function rebuildCommunityPickers() {
  const province = provinceOptions.value[provinceIndex.value] || null
  cityOptions.value = province && Array.isArray(province.children) ? province.children : []
  if (cityIndex.value >= cityOptions.value.length) cityIndex.value = 0
  const city = cityOptions.value[cityIndex.value] || null
  districtOptions.value = city && Array.isArray(city.children) ? city.children : []
  if (districtIndex.value >= districtOptions.value.length) districtIndex.value = 0
  const district = districtOptions.value[districtIndex.value] || null
  communityOptions.value = district && Array.isArray(district.children) ? district.children : []
  if (communityIndex.value >= communityOptions.value.length) communityIndex.value = 0
  syncSelectedCommunity()
}

function onProvinceChange(e) {
  communityEdited.value = true
  communityPrefilled.value = false
  communitySelectionActive.value = true
  provinceIndex.value = Number(e.detail.value || 0)
  cityIndex.value = 0
  districtIndex.value = 0
  communityIndex.value = 0
  rebuildCommunityPickers()
}

function onCityChange(e) {
  communityEdited.value = true
  communityPrefilled.value = false
  communitySelectionActive.value = true
  cityIndex.value = Number(e.detail.value || 0)
  districtIndex.value = 0
  communityIndex.value = 0
  rebuildCommunityPickers()
}

function onDistrictChange(e) {
  communityEdited.value = true
  communityPrefilled.value = false
  communitySelectionActive.value = true
  districtIndex.value = Number(e.detail.value || 0)
  communityIndex.value = 0
  rebuildCommunityPickers()
}

function onCommunityChange(e) {
  communityEdited.value = true
  communityPrefilled.value = false
  communitySelectionActive.value = true
  communityIndex.value = Number(e.detail.value || 0)
  syncSelectedCommunity()
}

function applyCommunitySelectionByCode(communityCode) {
  const target = String(communityCode || '').trim()
  if (!target) {
    communitySelectionActive.value = false
    rebuildCommunityPickers()
    return
  }
  for (let p = 0; p < provinceOptions.value.length; p += 1) {
    const province = provinceOptions.value[p]
    const cities = province.children || []
    for (let c = 0; c < cities.length; c += 1) {
      const city = cities[c]
      const districts = city.children || []
      for (let d = 0; d < districts.length; d += 1) {
        const district = districts[d]
        const communities = district.children || []
        const m = communities.findIndex(item => String(item.code || '') === target)
        if (m >= 0) {
          communitySelectionActive.value = true
          provinceIndex.value = p
          cityIndex.value = c
          districtIndex.value = d
          communityIndex.value = m
          rebuildCommunityPickers()
          return
        }
      }
    }
  }
  communitySelectionActive.value = false
  rebuildCommunityPickers()
}

async function loadCommunityTree(currentCommunityCode = '') {
  try {
    const res = await getCommunityTree()
    communityTree.value = buildCommunityRegionTree(extractData(res))
    communityLoadFailed.value = false
    provinceOptions.value = communityTree.value
    if (!communityEdited.value) applyCommunitySelectionByCode(currentCommunityCode)
    prefillCommunityFromAddress()
  } catch (error) {
    console.error('load community tree failed:', error)
    communityLoadFailed.value = true
    communityTree.value = buildCommunityRegionTree()
    provinceOptions.value = communityTree.value
    applyCommunitySelectionByCode('')
  }
}

function prefillCommunityFromAddress() {
  if (pageUnmounted || isSaving.value || communityEdited.value || formData.communityCode || String(userInfo.value.communityCode || '').trim() || String(userInfo.value.community || '').trim()) return
  const address = String(formData.location || '').trim()
  const parts = locatedCommunityAddress?.address === address ? locatedCommunityAddress.parts : {}
  const match = findCommunityByAddress(communityTree.value, address, parts)
  if (!match) return
  applyCommunitySelectionByCode(match.code)
  communityPrefilled.value = true
}

function checkTheme() {
  const theme = uni.getStorageSync('app_theme')
  isDarkTheme.value = theme === 'dark'
}

function goBack() {
  const pages = getCurrentPages()
    if (pages.length > 1) {
      uni.navigateBack()
    } else {
      uni.reLaunch({url: '/pages-nonTheme/settings'})
    }
}

function onUsernameInput() {
  // 只允许字母、数字、中文
  formData.username = formData.username.replace(/[^a-zA-Z0-9\u4e00-\u9fa5]/g, '')
}

const avatarPreview = computed(() => getAvatarUrl(formData.avatar || userInfo.value.avatar || getManifestIconPath('profile_user'), baseUrl))

function onAvatarTriggerClick() {
  if (!supportsAvatar) uploadAvatar()
}

function onChooseAvatar(event) {
  const avatarUrl = event?.detail?.avatarUrl
  if (avatarUrl) processAvatar(avatarUrl)
}

function onFormSubmit(event) {
  const checked = event?.detail?.value?.nickname
  if (typeof checked === 'string') formData.nickname = checked
  saveProfile()
}

function uploadAvatar() {
  chooseAppImage({
    count: 1,
    sizeType: ['compressed'],
    sourceType: ['album', 'camera'],
    success: (res) => { void processAvatar(res.tempFilePaths[0]) },
    fail: () => {
      uni.showToast({
        title: '选择图片失败',
        icon: 'none'
      })
    }
  })
}

async function processAvatar(tempFilePath) {
  try {
    uni.showLoading({ title: '压缩头像中...' })

    // 头像最长边 256，不放大小图；H5 优先 WebP，保留透明背景
    let base64Avatar
    let validation
    for (const maxSize of [256, 128, 64]) {
      base64Avatar = await compressImageToBase64(tempFilePath, maxSize, maxSize, 0.8, { preferWebp: true, preserveAspect: true })
      validation = validateAvatarSize(base64Avatar)
      if (validation.isValid) break
    }

    // 验证头像大小
    if (!validation.isValid) {
      uni.hideLoading()
      uni.showToast({
        title: validation.message,
        icon: 'none'
      })
      return
    }

    // 更新表单数据
    formData.avatar = base64Avatar

    uni.hideLoading()
    uni.showToast({
      title: `头像已更新 (${Math.round(validation.size / 1024)}KB)`,
      icon: 'success'
    })
  } catch (error) {
    uni.hideLoading()
    console.error('头像处理失败:', error)
    uni.showToast({
      title: '头像处理失败，请重试',
      icon: 'none'
    })
  }
}

function formatLocationResult(res) {
    if (res && typeof res.addresses === 'string' && res.addresses.trim()) return res.addresses.trim();
    const address = res && res.address
    if (typeof address === 'string' && address.trim()) return address.trim()
    if (address && typeof address === 'object') {
      const detail = [
        address.province,
        address.city,
        address.district,
        address.street,
        address.streetNum,
        address.poiName
      ].filter(Boolean).join('')
      if (detail) return detail
    }
    const name = String((res && (res.name || res.addressName)) || '').trim()
    if (name) return name
    const lat = res && (res.latitude || (res.coords && res.coords.latitude))
    const lng = res && (res.longitude || (res.coords && res.coords.longitude))
    if (lat && lng) return `${lat},${lng}`
}

function isAppPlusPlatform() {
  const platform = uni.getSystemInfoSync().uniPlatform
  return platform === 'app' || platform === 'app-plus'
}

function getAppCurrentLocation() {
  return new Promise((resolve, reject) => {
    if (typeof plus === 'undefined' || !plus.geolocation || typeof plus.geolocation.getCurrentPosition !== 'function') {
      reject(new Error('当前环境不支持原生定位'))
      return
    }
    plus.geolocation.getCurrentPosition(
      (position) => resolve(position),
      (error) => reject(error),
      {
        provider: 'system',
        geocode: false,
        timeout: 15000
      }
    )
  })
}

function fillCurrentLocation() {
  uni.showLoading({ title: '定位中...' })
  const useNativeLocation = isAppPlusPlatform() && typeof plus !== 'undefined'
  const isWeixinMiniProgram = uni.getSystemInfoSync().uniPlatform === 'mp-weixin'
  let locationTask
  // #ifdef H5
  locationTask = getCurrentAddress()
  // #endif
  // #ifndef H5
  locationTask = isWeixinMiniProgram
    ? getUserLocationOnce('gcj02', { interactive: true, isCurrent: () => !pageUnmounted && !isSaving.value }).then(point => resolveLocationAddress(point.latitude, point.longitude, point.accuracy))
    : useNativeLocation
    ? getAppCurrentLocation()
    : new Promise((resolve, reject) => {
        if (typeof uni.getLocation !== 'function') {
          reject(new Error('当前环境不支持定位'))
          return
        }
        uni.getLocation({
          type: 'gcj02',
          geocode: false,
          success: resolve,
          fail: reject
        })
      })

  // #endif
  locationTask
    .then(async (res) => {
      if (pageUnmounted || isSaving.value) return
      const locationText = formatLocationResult(res)
      const lat = res && (res.latitude || (res.coords && res.coords.latitude))
      const lng = res && (res.longitude || (res.coords && res.coords.longitude))

      // 系统未返回地址时，使用共享地址服务补全详情。
      if (locationText && lat && lng && /^[-+]?\d+\.?\d+,\s*[-+]?\d+\.?\d+$/.test(locationText)) {
        let finalAddress = locationText
        try {
          let point = { latitude: lat, longitude: lng }
          // #ifndef H5
          if (useNativeLocation) point = wgs84ToGcj02(lat, lng)
          // #endif
          const result = await resolveLocationAddress(point.latitude, point.longitude, res.accuracy || res.coords?.accuracy)
          finalAddress = result.address || locationText
        } catch (_) { /* 保留原有原生定位结果，用户仍可补充地址。 */ }
        if (pageUnmounted || isSaving.value) return
        formData.location = finalAddress
        uni.setStorageSync('bookingAddress', formData.location)
        uni.showToast({ title: '地址已更新', icon: 'success' })
        return
      }

      if (locationText) {
        formData.location = locationText
        uni.setStorageSync('bookingAddress', formData.location)
        uni.showToast({ title: '地址已更新', icon: 'success' })
      } else {
        uni.showToast({ title: '定位成功，请补充详细地址', icon: 'none' })
      }
    })
    .catch((err) => {
      if (pageUnmounted || isSaving.value || isLocationCancelled(err)) return
      console.warn('获取当前位置失败:', err)
      const message = isAppPlusPlatform()
        ? '定位失败，请检查系统定位权限'
        : '定位失败，请手动输入'
      uni.showToast({ title: message, icon: 'none' })
    })
    .finally(() => {
      uni.hideLoading()
    })
}

function openNearbyPicker() {
  showNearbyPicker.value = true
  nearbySearchQuery.value = ''
  nearbyResults.value = []
  nearbyError.value = ''
  loadNearbyPlaces()
}

function closeNearbyPicker() {
  showNearbyPicker.value = false
  nearbyLocation = null
  nearbyRevision++
}

async function loadNearbyPlaces(keyword = '') {
  const token = ++nearbyRevision
  const current = () => !pageUnmounted && showNearbyPicker.value && token === nearbyRevision
  const query = String(keyword || '').trim()
  nearbyLoading.value = true
  nearbyError.value = ''
  try {
    const { latitude, longitude } = nearbyLocation ||
      await getUserLocationOnce('gcj02', { interactive: true, isCurrent: current })
    if (!current()) return
    nearbyLocation = { latitude, longitude }
    const list = query
      ? (await searchPlaces(query, latitude, longitude, 2000))?.data
      : (await resolveLocationAddress(latitude, longitude, undefined, { includePois: true })).places
    if (!current()) return
    nearbyResults.value = Array.isArray(list) ? list : []
    if (!nearbyResults.value.length) nearbyError.value = '附近没有推荐地点，可以搜索地点名称'
  } catch (error) {
    if (current()) nearbyError.value = error?.message || '加载附近地点失败'
  } finally {
    if (current()) nearbyLoading.value = false
  }
}

function onNearbySearch() {
  loadNearbyPlaces(nearbySearchQuery.value)
}

function selectNearbyPlace(item) {
  const title = String(item && (item.title || item.name) || '').trim()
  const addr = String(item && (item.address || item.addr) || '').trim()
  let finalText = ''
  if (title && addr) {
    finalText = addr.includes(title) ? addr : `${title} ${addr}`
  } else {
    finalText = title || addr
  }
  if (!finalText && item && item.location && item.location.lat && item.location.lng) {
    finalText = `${item.location.lat},${item.location.lng}`
  }
  if (finalText) {
    formData.location = finalText
    uni.setStorageSync('bookingAddress', formData.location)
    uni.showToast({ title: '地址已更新', icon: 'success' })
  }
  closeNearbyPicker()
}

function selectLocation() {
  autoLocationCancelled = true
  locationEdited.value = true
  autoLocationHint.value = ''
  const systemInfo = uni.getSystemInfoSync()
  const uniPlatform = systemInfo.uniPlatform

  // H5 环境：打开腾讯优先、OSM 备用的地图选点弹窗
  if (uniPlatform === 'web') {
    openMapPicker()
    return
  }

  if (uniPlatform === 'app' || uniPlatform === 'app-plus') {
    openNearbyPicker()
    return
  }

  // 小程序端使用 uni 自带的地图选择
  if (uniPlatform === 'mp-weixin') {
    chooseMiniLocation({ isCurrent: () => !pageUnmounted && !isSaving.value }).then((res) => {
      if (pageUnmounted || isSaving.value) return
      const address = String(res.address || '').trim()
      const name = String(res.name || '').trim()
      const full = address && name && !address.includes(name) ? `${address} ${name}` : address || name
      if (!full) {
        uni.showToast({ title: '未获取到详细地址，请手动输入', icon: 'none' })
        return
      }
      formData.location = full
    }).catch((error) => {
      if (!pageUnmounted && !isSaving.value && !isLocationCancelled(error)) uni.showToast({ title: '定位失败，请手动输入', icon: 'none' })
    })
  } else if (typeof uni.chooseLocation === 'function') {
    uni.chooseLocation({
      success: (res) => {
        if (pageUnmounted || isSaving.value) return
        const address = String(res.address || '').trim()
        const name = String(res.name || '').trim()
        const full = address && name && !address.includes(name) ? `${address} ${name}` : address || name
        if (!full) {
          uni.showToast({ title: '未获取到详细地址，请手动输入', icon: 'none' })
          return
        }
        formData.location = full
      },
      fail: (error) => {
        if (!isLocationCancelled(error)) uni.showToast({ title: '定位失败，请手动输入', icon: 'none' })
      }
    })
  } else {
    uni.showToast({ title: '当前环境不支持地图选址，请手动输入', icon: 'none' })
  }
}

function onLocationInput() {
  locationEdited.value = true
  autoLocationHint.value = ''
}

// ===== H5 地图选点弹窗 =====
function openMapPicker() {
  const token = ++mapRevision
  showMapPicker.value = true
  mapSearchQuery.value = ''
  mapSelectedAddress.value = formData.location || ''
  mapNearbyPlaces.value = []
  mapSelectedLat.value = null
  mapSelectedLng.value = null
  initMap(token)
}

function closeMapPicker() {
  mapAbort?.abort(); mapAbort = null
  ++mapRevision
  ++mapSelectionRevision
  showMapPicker.value = false
  if (mapInstance) mapInstance.remove()
  mapInstance = null
  mapMarker = null
  mapLibrary = null
}

async function initMap(token) {
  // #ifdef H5
  await nextTick()
  if (pageUnmounted || !showMapPicker.value || token !== mapRevision) return
  const container = document.getElementById('map-container')
  if (!container) return
  if (mapInstance) mapInstance.remove()
  mapInstance = null
  mapMarker = null
  mapLibrary = null

  const coordinates = parseCoordsFromAddress(formData.location)
  try {
    mapAbort?.abort(); mapAbort = new AbortController()
    const created = await createPreferredWebMap(container, {
      signal: mapAbort.signal,
      center: coordinates || [35.86, 104.19],
      zoom: coordinates ? 15 : 5
    })
    if (pageUnmounted || !showMapPicker.value || token !== mapRevision) { created.map.remove(); return }
    mapInstance = created.map
    mapLibrary = created.library
    mapInstance.on('click', (event) => {
      const { lat, lng } = event.latlng
      placeMarker(lat, lng)
      reverseGeocode(lat, lng)
    })
    if (formData.location && !coordinates) {
      mapSearchQuery.value = formData.location
      await searchAddress(true)
    } else {
      const selectionToken = mapSelectionRevision
      const current = () => !pageUnmounted && showMapPicker.value && token === mapRevision && selectionToken === mapSelectionRevision
      const point = coordinates ? { latitude: coordinates[0], longitude: coordinates[1] } :
        await getUserLocationOnce('wgs84', { interactive: true, isCurrent: current }).catch(() => null)
      if (!point || !current()) return
      mapInstance.setView([point.latitude, point.longitude], 16)
      placeMarker(point.latitude, point.longitude)
      await reverseGeocode(point.latitude, point.longitude)
    }
  } catch (_) {
    if (!pageUnmounted && showMapPicker.value && token === mapRevision) uni.showToast({ title: '地图加载失败，请稍后重试', icon: 'none' })
  }
  // #endif
}

function placeMarker(lat, lng) {
  if (mapMarker) {
    mapInstance.removeLayer(mapMarker)
  }
  mapMarker = mapLibrary.marker([lat, lng], { draggable: true })
    .addTo(mapInstance)
    .bindPopup('所选位置')
    .openPopup()

  mapSelectedLat.value = lat
  mapSelectedLng.value = lng

  // 拖拽结束更新
  mapMarker.on('dragend', () => {
    const pos = mapMarker.getLatLng()
    mapSelectedLat.value = pos.lat
    mapSelectedLng.value = pos.lng
    reverseGeocode(pos.lat, pos.lng)
  })
}

async function reverseGeocode(lat, lng, keepAddress = false) {
  const token = mapRevision
  const selectionToken = ++mapSelectionRevision
  mapNearbyPlaces.value = []
  try {
    const result = await resolveLocationAddress(lat, lng, undefined, { includePois: true })
    if (pageUnmounted || !showMapPicker.value || token !== mapRevision || selectionToken !== mapSelectionRevision) return
    if (!keepAddress) mapSelectedAddress.value = result.address || `${lat},${lng}`
    mapNearbyPlaces.value = result.places || []
  } catch {
    if (!keepAddress && !pageUnmounted && showMapPicker.value && token === mapRevision && selectionToken === mapSelectionRevision) mapSelectedAddress.value = `${lat},${lng}`
  }
}

function selectMapNearbyPlace(place) {
  if (!mapInstance) return
  ++mapSelectionRevision
  const { mapLatitude, mapLongitude } = place
  mapInstance.setView([mapLatitude, mapLongitude], 16)
  placeMarker(mapLatitude, mapLongitude)
  const name = place.title || place.name
  const address = place.address || place.addr
  mapSelectedAddress.value = address && !address.includes(name) ? `${address} ${name}` : address || name
}

async function searchAddress(prefill = false) {
  // #ifdef H5
  const query = mapSearchQuery.value.trim()
  if (!query || !mapInstance) return
  const token = mapRevision
  const selectionToken = ++mapSelectionRevision
  mapNearbyPlaces.value = []
  const center = mapInstance.getCenter()
  uni.showLoading({ title: '搜索中...' })
  try {
    const results = await searchMapPlaces(query, { latitude: center.lat, longitude: center.lng, limit: 5 })
    if (pageUnmounted || !showMapPicker.value || token !== mapRevision || selectionToken !== mapSelectionRevision) return
    if (results?.length) {
      const place = results[0]
      mapInstance.setView([place.latitude, place.longitude], 16)
      placeMarker(place.latitude, place.longitude)
      mapSelectedAddress.value = place.address && place.name && !place.address.includes(place.name) ? `${place.address} ${place.name}` : place.address || place.name
      if (prefill === true) await reverseGeocode(place.latitude, place.longitude, true)
    } else {
      uni.showToast({ title: '未找到该地址', icon: 'none' })
    }
  } catch {
    if (!pageUnmounted && showMapPicker.value && token === mapRevision && selectionToken === mapSelectionRevision) uni.showToast({ title: '搜索失败，请重试', icon: 'none' })
  } finally {
    uni.hideLoading()
  }
  // #endif
}

function parseCoordsFromAddress(addr) {
  if (!addr) return null
  const match = addr.match(/([-+]?\d+\.?\d+)\s*,\s*([-+]?\d+\.?\d+)/)
  if (match) {
    return [parseFloat(match[1]), parseFloat(match[2])]
  }
  return null
}

function confirmMapLocation() {
  if (mapSelectedAddress.value) {
    formData.location = mapSelectedAddress.value
  } else if (mapSelectedLat.value && mapSelectedLng.value) {
    formData.location = `${mapSelectedLat.value},${mapSelectedLng.value}`
  }
  closeMapPicker()
  uni.showToast({ title: '地址已更新', icon: 'success' })
}

async function saveProfile() {
  autoLocationCancelled = true
  autoLocationHint.value = ''
  if (isSaving.value) return
  // 验证必填项
  if (!formData.username || formData.username.trim() === '') {
    uni.showToast({
      title: '用户名不能为空',
      icon: 'none'
    })
    return
  }

  if (formData.username.length < 2) {
    uni.showToast({
      title: '用户名至少2个字符',
      icon: 'none'
    })
    return
  }

  const nicknameValidation = nicknameError(formData.nickname)
  if (nicknameValidation) {
    uni.showToast({ title: nicknameValidation, icon: 'none' })
    return
  }
  isSaving.value = true

  try {
    // 调用 API 保存用户资料
    const payload = {
      username: formData.username,
      avatar: formData.avatar || userInfo.value.avatar,
      bio: formData.bio,
      email: formData.email,
      location: formData.location
    }
    if (!formData.phoneVerified) payload.phone = formData.phone
    payload.nickname = formData.nickname.trim()
    if (provinceOptions.value.length && communitySelectionActive.value && formData.communityCode) {
      payload.provinceCode = formData.provinceCode
      payload.cityCode = formData.cityCode
      payload.districtCode = formData.districtCode
      payload.communityCode = formData.communityCode
    }
    const response = await userApi.updateUserProfile(payload)

    // 更新本地存储的 userInfo
    const updatedUserInfo = {
      ...userInfo.value,
      username: formData.username,
      avatar: formData.avatar || userInfo.value.avatar
    }
    
    updatedUserInfo.nickname = formData.nickname.trim()
    // 保存到本地存储
    uni.setStorageSync('userInfo', updatedUserInfo)
    userInfo.value = updatedUserInfo

    uni.showToast({
      title: '保存成功',
      icon: 'success'
    })

    setTimeout(() => {
      goBack()
    }, 500)
  } catch (error) {
    console.error('保存用户资料失败:', error)
    uni.showToast({
      title: error?.msg || '保存失败，请重试',
      icon: 'none'
    })
  } finally {
    isSaving.value = false
  }
}

function loadUserInfo() {
  isLoading.value = true
  userApi.getUserProfile()
    .then(response => {
      // 假设服务器返回的数据结构为: { code: 0, data: {...} }
      const data = response.data || response
      userInfo.value = data
      
      // 更新表单数据
      formData.username = data.username || ''
      formData.nickname = data.nickname || ''
      formData.avatar = data.avatar || ''
      formData.bio = data.bio || ''
      formData.phone = data.phone || ''
      formData.phoneVerified = data.phoneVerified === true
      formData.email = data.email || ''
      if (!locationEdited.value && !autoLocationCancelled && !String(formData.location || '').trim()) formData.location = data.location || ''
      loadCommunityTree(data.communityCode || '')
    })
    .catch(error => {
        console.error('获取用户资料失败:', error)
        uni.showToast({
            title: error?.msg || '加载用户资料失败',
            icon: 'none'
        })
    })
    .finally(() => {
      isLoading.value = false
      if (!String(formData.location || '').trim() && !locationEdited.value) {
        fillCurrentAddress()
      }
    })
}

async function fillCurrentAddress() {
  if (pageUnmounted || autoLocationCancelled || locationEdited.value || String(formData.location || '').trim()) return
  autoLocationHint.value = '正在获取当前位置…'
  try {
    const result = await getCurrentAddress()
    if (pageUnmounted || autoLocationCancelled || locationEdited.value || String(formData.location || '').trim()) return
    const address = String(result?.address || '').trim()
    if (!address) throw new Error('未获取到地址')
    const { region, detail } = splitShopAddress(address, result?.parts || {})
    formData.location = composeShopAddress(region, detail) || address
    locatedCommunityAddress = { address: formData.location.trim(), parts: result.parts || {} }
    autoLocationHint.value = ''
  } catch (error) {
    if (!pageUnmounted && !autoLocationCancelled && !locationEdited.value && !String(formData.location || '').trim()) {
      autoLocationHint.value = '未能获取当前位置，请手动输入或点击定位'
    }
  }
}

watch(() => formData.location, () => prefillCommunityFromAddress())

onMounted(() => {
  checkTheme()
  loadUserInfo()
})

onBeforeUnmount(() => {
  pageUnmounted = true
  autoLocationCancelled = true
  closeMapPicker()
  closeNearbyPicker()
})
</script>

<style scoped>
.profile-identity-entry { display:flex; align-items:center; justify-content:space-between; gap:20rpx; padding-bottom:28rpx; margin-bottom:28rpx; border-bottom:1rpx solid rgba(148,163,184,.2); }
.profile-identity-entry > view { flex:1; min-width:0; }
.profile-identity-hint { display:block; color:#6b7280; font-size:23rpx; line-height:1.6; margin-top:8rpx; }
.profile-identity-action { color:#059669; font-size:25rpx; flex-shrink:0; }
.dark-theme .profile-identity-hint { color:#a8b4c4; }
.dark-theme .profile-identity-action { color:#34d399; }

.edit-profile-container {
  min-height: 100vh;
  background: linear-gradient(180deg, #f0fdf4 0%, #f5f7fa 30%, #f0f9ff 70%, #f5f7fa 100%);
  position: relative;
  overflow: hidden;
  transition: all 0.3s ease;
}

.edit-profile-container.dark-theme {
  background: linear-gradient(135deg, #1a1a3e 0%, #15213a 30%, #1e2a5f 70%, #2d1b4e 100%);
}

.bg-effects {
  position: fixed;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  z-index: 1;
  pointer-events: none;
}

.bg-gradient {
  width: 100%;
  height: 100%;
  background: inherit;
}

/* 返回按钮 */
.back-btn {
  position: fixed;
  top: 65rpx;
  left: 25rpx;
  width: 80rpx;
  height: 80rpx;
  background: rgba(255, 255, 255, 0.9);
  backdrop-filter: blur(10px);
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 100;
  box-shadow: 0 4rpx 12rpx rgba(0, 0, 0, 0.1);
  transition: all 0.3s ease;
}

.back-btn:active {
  transform: scale(0.9);
}

.edit-profile-container.dark-theme .back-btn {
  background: rgba(137, 136, 136, 0.503);
  border: 2px solid rgba(255, 255, 255, 0.156);
}

.back-btn text {
  font-size: 32rpx;
  font-weight: bold;
  color: #059669;
}

.edit-profile-container.dark-theme .back-btn text {
  color: #5B8DEE;
}

/* 头部 */
.edit-header {
  position: relative;
  z-index: 10;
  background: linear-gradient(135deg, #059669 0%, #047857 100%);
  padding: 40rpx 30rpx 30rpx;
  margin-bottom: 20rpx;
  box-shadow: 0 4rpx 12rpx rgba(0, 0, 0, 0.1);
  text-align: center;
}

.edit-profile-container.dark-theme .edit-header {
  background: linear-gradient(135deg, #1a1a3e 0%, #16213e 100%);
}

.header-content {
  display: flex;
  align-items: center;
  justify-content: center;
  margin-top: 20rpx;
  min-height: 72rpx;
}

.header-title {
  display: flex;
  align-items: center;
  gap: 12rpx;
  font-size: 40rpx;
  line-height: 1.4;
  font-weight: 700;
  color: #fff;
  text-align: center;
}

.edit-profile-container.dark-theme .header-title {
  color: #e0e0e0;
}

/* 编辑内容 */
.edit-content {
  position: relative;
  z-index: 10;
  padding: 0 20rpx 100rpx;
}

/* 头像部分 */
.avatar-section {
  margin-bottom: 40rpx;
}

.section-label {
  font-size: 24rpx;
  font-weight: 600;
  color: #059669;
  margin-bottom: 15rpx;
  padding: 0 5rpx;
}

.edit-profile-container.dark-theme .section-label {
  color: #5B8DEE;
}

.avatar-wrapper {
  position: relative;
  width: 180rpx;
  height: 180rpx;
  margin: 0 auto;
  border-radius: 50%;
  overflow: hidden;
  box-shadow: 0 8rpx 24rpx rgba(0, 0, 0, 0.15);
}

.avatar-image {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.avatar-overlay {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8rpx;
  opacity: 0;
  transition: opacity 0.3s ease;
}

.avatar-wrapper:active .avatar-overlay {
  opacity: 1;
}

.overlay-icon {
  font-size: 48rpx;
}

.overlay-text {
  font-size: 24rpx;
  color: #fff;
  font-weight: 500;
}

/* 头像画布：离屏渲染，避免小程序 canvas 在 display:none 下绘制失效 */
.avatar-canvas {
  position: fixed;
  left: -10000px;
  top: 0;
  width: 256px;
  height: 256px;
  pointer-events: none;
}

/* 小程序头像按钮：重置 button 默认样式，外观与 H5 的 .avatar-wrapper 对齐 */
.avatar-trigger {
  display: block;
  width: 180rpx;
  height: 180rpx;
  margin: 0 auto;
  padding: 0;
  background: transparent;
  border: none;
  line-height: 1;
  overflow: visible;
}

.avatar-trigger::after {
  border: none;
}

.avatar-trigger-hover .avatar-overlay {
  opacity: 1;
}

/* 表单区域 */
.form-section {
  background: rgba(255, 255, 255, 0.95);
  backdrop-filter: blur(10px);
  border-radius: 20rpx;
  padding: 30rpx;
  margin-bottom: 30rpx;
  box-shadow: 0 4rpx 16rpx rgba(0, 0, 0, 0.08);
}

.edit-profile-container.dark-theme .form-section {
  background: rgba(30, 30, 50, 0.85);
}

.form-section-title {
  font-size: 30rpx;
  font-weight: 700;
  color: #1f2937;
  margin-bottom: 24rpx;
}

.edit-profile-container.dark-theme .form-section-title {
  color: #e0e0e0;
}

.form-group {
  margin-bottom: 10rpx;
}

.form-group:last-child {
  margin-bottom: 0;
}

.form-label {
  display: flex;
  align-items: center;
  margin-bottom: 12rpx;
}

.label-text {
  font-size: 28rpx;
  font-weight: 600;
  color: #1f2937;
}

.edit-profile-container.dark-theme .label-text {
  color: #e0e0e0;
}

.label-required {
  color: #ef4444;
  margin-left: 4rpx;
}

.form-input,
.form-textarea {
  width: 100%;
  padding: 16rpx 20rpx;
  background: rgba(255, 255, 255, 0.8);
  border: 2rpx solid rgba(5, 150, 105, 0.2);
  border-radius: 12rpx;
  font-size: 28rpx;
  color: #1f2937;
  transition: all 0.3s ease;
  box-sizing: border-box;
}

.edit-profile-container.dark-theme .form-input,
.edit-profile-container.dark-theme .form-textarea {
  background: rgba(20, 20, 40, 0.6);
  border-color: rgba(91, 141, 238, 0.2);
  color: #e0e0e0;
}

.form-input:focus,
.form-textarea:focus {
  border-color: #059669;
  background: #fff;
  box-shadow: 0 0 0 3rpx rgba(5, 150, 105, 0.1);
}

.edit-profile-container.dark-theme .form-input:focus,
.edit-profile-container.dark-theme .form-textarea:focus {
  border-color: #5B8DEE;
  background: rgba(20, 20, 40, 0.8);
  box-shadow: 0 0 0 3rpx rgba(91, 141, 238, 0.15);
}
.form-input {
  min-height: 70rpx;
  display: block;
  box-sizing: border-box;
}

.community-grid {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
}

.picker-cell {
  width: 49%;
  margin-bottom: 12rpx;
}

.picker-field {
  margin-bottom: 0;
  display: flex;
  align-items: center;
}

.form-textarea {
  height: 160rpx;
  resize: vertical;
  font-family: inherit;
}

.input-hint {
  font-size: 20rpx;
  color: #9ca3af;
  margin-top: 8rpx;
  text-align: right;
}

.edit-profile-container.dark-theme .input-hint {
  color: #a0a0c0;
}

/* 位置输入 */
.location-wrapper {
  display: flex;
  align-items: center;
  gap: 10rpx;
}

.location-field {
  flex: 1;
}

.location-action {
  width: 68rpx;
  height: 68rpx;
  border-radius: 50%;
  background: #059669;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #fff;
  font-size: 28rpx;
  box-shadow: 0 4rpx 12rpx rgba(5, 150, 105, 0.3);
}

.location-action:active {
  transform: scale(0.95);
}

.edit-profile-container.dark-theme .location-action {
  background: #5B8DEE;
  box-shadow: 0 4rpx 12rpx rgba(91, 141, 238, 0.4);
}

/* 操作按钮 */
.action-buttons {
  display: flex;
  gap: 15rpx;
  padding: 0 20rpx;
}

.btn-cancel,
.btn-save {
  flex: 1;
  padding: 18rpx 30rpx;
  border-radius: 12rpx;
  font-size: 28rpx;
  font-weight: 600;
  text-align: center;
  transition: all 0.3s ease;
}

.btn-cancel {
  background: rgba(0, 0, 0, 0.05);
  color: #6b7280;
}

.edit-profile-container.dark-theme .btn-cancel {
  background: rgba(91, 141, 238, 0.1);
  color: #b0b0d0;
}

.btn-cancel:active {
  transform: scale(0.98);
}

.btn-save {
  background: linear-gradient(135deg, #059669 0%, #047857 100%);
  color: #fff;
  box-shadow: 0 4rpx 12rpx rgba(5, 150, 105, 0.2);
}

.edit-profile-container.dark-theme .btn-save {
  background: linear-gradient(135deg, #5B8DEE 0%, #4c63d2 100%);
  box-shadow: 0 4rpx 12rpx rgba(91, 141, 238, 0.2);
}

.btn-save:active {
  transform: scale(0.98);
}

.btn-save.loading {
  opacity: 0.8;
}

/* #ifdef MP-WEIXIN */
/* 小程序端保存按钮改用原生 button 以触发表单提交，需重置其默认样式 */
.btn-save {
  display: block;
  margin: 0;
  line-height: 1.5;
  box-sizing: border-box;
}

.btn-save::after {
  border: none;
}
/* #endif */

/* ===== H5 地图选点弹窗 ===== */
.map-picker-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.5);
  z-index: 9999;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 30rpx;
}

.map-picker-modal {
  width: 100%;
  max-width: 700rpx;
  max-height: 85vh;
  background: #fff;
  border-radius: 24rpx;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  box-shadow: 0 20rpx 60rpx rgba(0, 0, 0, 0.3);
}

.map-picker-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 24rpx 30rpx;
  border-bottom: 1rpx solid #eee;
}

.map-picker-title {
  font-size: 32rpx;
  font-weight: 700;
  color: #1f2937;
}

.map-picker-close {
  font-size: 36rpx;
  color: #999;
  padding: 10rpx;
}

.map-picker-close:active {
  color: #333;
}

.map-picker-search {
  display: flex;
  align-items: center;
  gap: 16rpx;
  padding: 16rpx 30rpx;
  border-bottom: 1rpx solid #eee;
}

.map-search-input {
  flex: 1;
  height: 64rpx;
  padding: 0 20rpx;
  border: 2rpx solid #ddd;
  border-radius: 12rpx;
  font-size: 26rpx;
  color: #333;
  background: #f9f9f9;
}

.map-search-input:focus {
  border-color: #059669;
  background: #fff;
}

.map-search-btn {
  padding: 12rpx 24rpx;
  background: #059669;
  color: #fff;
  border-radius: 10rpx;
  font-size: 26rpx;
  font-weight: 500;
  white-space: nowrap;
}

.map-search-btn:active {
  opacity: 0.8;
}

.map-picker-body {
  position: relative;
  width: 100%;
  height: 600rpx;
  min-height: 400rpx;
}

.map-nearby-places {
  height: 18vh;
  padding: 0 26rpx;
  box-sizing: border-box;
}

.map-container {
  position: relative;
  z-index: 0;
  isolation: isolate;
  width: 100%;
  height: 100%;
  overflow: hidden;
}

.map-center-marker {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -100%);
  font-size: 48rpx;
  z-index: 1000;
  pointer-events: none;
  text-shadow: 0 2rpx 8rpx rgba(0, 0, 0, 0.3);
}

.map-picker-footer {
  padding: 20rpx 30rpx;
  border-top: 1rpx solid #eee;
  background: #fafafa;
}

.map-selected-addr {
  display: flex;
  align-items: flex-start;
  gap: 8rpx;
  margin-bottom: 16rpx;
}

.map-addr-label {
  font-size: 24rpx;
  color: #666;
  white-space: nowrap;
  margin-top: 2rpx;
}

.map-addr-text {
  font-size: 24rpx;
  color: #333;
  line-height: 1.5;
  word-break: break-all;
}

.map-picker-actions {
  display: flex;
  gap: 16rpx;
}

.map-btn {
  flex: 1;
  padding: 16rpx 0;
  border-radius: 12rpx;
  font-size: 28rpx;
  font-weight: 600;
  text-align: center;
}

.map-btn-cancel {
  background: #f0f0f0;
  color: #666;
}

.map-btn-cancel:active {
  background: #e0e0e0;
}

.map-btn-confirm {
  background: linear-gradient(135deg, #059669, #047857);
  color: #fff;
}

.map-btn-confirm:active {
  opacity: 0.9;
}

/* ===== App 附近地点弹窗 ===== */
.nearby-picker-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.5);
  z-index: 9999;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 30rpx;
}

.nearby-picker-modal {
  width: 100%;
  max-width: 700rpx;
  max-height: 80vh;
  background: #fff;
  border-radius: 24rpx;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  box-shadow: 0 20rpx 60rpx rgba(0, 0, 0, 0.3);
}

.nearby-picker-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 24rpx 30rpx;
  border-bottom: 1rpx solid #eee;
}

.nearby-picker-title { font-size: 32rpx; font-weight: 700; color: #1f2937; }
.nearby-picker-close { font-size: 36rpx; color: #999; padding: 10rpx; }
.nearby-picker-close:active { color: #333; }

.nearby-picker-search {
  display: flex;
  align-items: center;
  gap: 16rpx;
  padding: 16rpx 30rpx;
  border-bottom: 1rpx solid #eee;
}

.nearby-search-input {
  flex: 1;
  height: 64rpx;
  padding: 0 20rpx;
  border: 2rpx solid #ddd;
  border-radius: 12rpx;
  font-size: 26rpx;
  color: #333;
  background: #f9f9f9;
}

.nearby-search-input:focus { border-color: #059669; background: #fff; }

.nearby-search-btn {
  padding: 12rpx 24rpx;
  background: #059669;
  color: #fff;
  border-radius: 10rpx;
  font-size: 26rpx;
  font-weight: 500;
  white-space: nowrap;
}

.nearby-search-btn:active { opacity: 0.8; }

.nearby-picker-body {
  padding: 12rpx 0 20rpx;
  max-height: 60vh;
}

.nearby-loading,
.nearby-error {
  padding: 24rpx 30rpx;
  color: #6b7280;
  font-size: 26rpx;
}

.nearby-list { max-height: 56vh; }

.nearby-item {
  padding: 20rpx 30rpx;
  border-bottom: 1rpx solid #f0f0f0;
}

.nearby-item:active { background: #f9fafb; }

.nearby-name { display: block; font-size: 28rpx; font-weight: 600; color: #111827; }
.nearby-addr { display: block; margin-top: 6rpx; font-size: 24rpx; color: #6b7280; }
</style>
