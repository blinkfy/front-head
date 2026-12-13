<template>
  <view class="security-page" :class="{ 'dark-theme': isDarkTheme }">
    <view class="page-header">
      <view class="nav-bar">
        <view class="back-btn" role="button" aria-label="返回设置" @click="goBack">
          <ManifestIcon id="back" :scale="1" />
        </view>
        <view class="page-title"><ManifestIcon id="account_management" size="48rpx" /><text>账号与安全</text></view>
      </view>
    </view>

    <view class="page-content">
      <view class="account-card">
        <view class="account-icon">
          <image v-if="!avatarFailed" class="account-avatar" :src="avatarUrl" mode="aspectFill" @error="avatarFailed = true" />
          <ManifestIcon v-else id="profile_user" size="64rpx" />
        </view>
        <view class="account-info">
          <text class="account-label">当前登录账号</text>
          <text class="account-name">{{ username || (profileLoading ? '正在加载…' : '暂时无法获取账号') }}</text>
          <text class="account-hint">登录用户名与个人昵称可不同</text>
        </view>
        <button v-if="profileError" class="retry-btn" @click="loadProfile">重试</button>
      </view>

      <view class="settings-section">
        <text class="section-title">账号与安全</text>
        <view class="setting-item">
          <ManifestIcon class="item-icon" id="device_connect" size="44rpx" />
          <view class="item-info"><view class="item-heading"><text class="item-title">{{ profile.phoneVerified ? maskPhone(profile.phone) : '尚未绑定' }}</text><text class="status-tag" :class="{ bound: profile.phoneVerified }">{{ profile.phoneVerified ? '已验证' : '建议绑定' }}</text></view><text class="item-desc">{{ profile.phoneVerified ? '此号码用于账号安全与密码找回' : '绑定后可用于密码找回，不影响现有登录方式' }}</text></view>
          <button class="retry-btn" @click="togglePhoneBind">{{ phoneBindOpen ? '收起' : profile.phoneVerified ? '更换手机号' : '绑定手机号' }}</button>
        </view>
        <view v-if="phoneBindOpen" class="phone-bind-form">
          <input v-model="bindPhoneValue" class="phone-field" type="number" maxlength="11" :placeholder="profile.phoneVerified ? '新手机号' : '手机号'" />
          <view class="phone-code-row"><input v-model="bindSmsCode" class="phone-field" type="number" maxlength="6" placeholder="短信验证码" /><button class="retry-btn" :disabled="bindBusy || bindCountdown > 0" @click="sendBindCode">{{ bindBusy ? '发送中' : bindCountdown ? `${bindCountdown}s` : '获取验证码' }}</button></view>
          <input v-model="bindPassword" class="phone-field" password maxlength="64" placeholder="当前登录密码" />
          <text v-if="bindError" class="phone-bind-error">{{ bindError }}</text>
          <button class="phone-bind-submit" :disabled="bindBusy" @click="submitPhoneBind">{{ bindBusy ? '处理中…' : profile.phoneVerified ? '确认更换' : '确认绑定' }}</button>
        </view>

        <view class="setting-item actionable" role="button" @click="goEditUsername">
          <ManifestIcon class="item-icon" id="edit_profile" size="44rpx" />
          <view class="item-info">
            <text class="item-title">修改登录用户名</text>
            <text class="item-desc">用于密码登录，与个人昵称分别设置</text>
          </view>
          <ManifestIcon class="item-arrow" id="chevron_right" size="28rpx" />
        </view>
        <view class="setting-item actionable" role="button" @click="goChangePassword">
          <ManifestIcon class="item-icon" id="password" size="44rpx" />
          <view class="item-info">
            <text class="item-title">修改密码</text>
            <text class="item-desc">验证当前密码后，设置新的登录密码</text>
          </view>
          <ManifestIcon class="item-arrow" id="chevron_right" size="28rpx" />
        </view>
        <!-- #ifdef APP-PLUS || H5 || MP-WEIXIN -->
        <view class="setting-item">
          <ManifestIcon class="item-icon" id="password" size="44rpx" />
          <view class="item-info">
            <text class="item-title">{{ biometricLabel }}</text>
            <text class="item-desc">{{ biometricDescription }}</text>
          </view>
          <switch :key="biometricSwitchVersion" class="login-switch" :checked="biometricState.enabled" :disabled="biometricBusy || (!biometricSupport.supported && !biometricState.enabled)" :color="isDarkTheme ? '#5B8DEE' : '#059669'" :aria-label="biometricLabel" @change="toggleBiometric" />
        </view>
        <view v-if="(biometricState.enabled || biometricState.enrollmentError) && !biometricBound && biometricSupport.supported && biometricSupport.enrolled" class="setting-item">
          <view class="item-info"><text class="item-desc">验证后即可使用</text></view>
          <button class="retry-btn" :disabled="biometricBusy || !profile.id" @click="enableBiometric">完成授权</button>
        </view>
        <view v-if="quickLoginPlatform === 'web' && biometricState.enabled && !biometricBound && biometricState.previousCredentialId && biometricSupport.enrolled" class="setting-item">
          <view class="item-info"><text class="item-desc">原通行密钥已删除或不可用？</text></view>
          <button class="retry-btn" :disabled="biometricBusy || !profile.id" @click="createNewPasskey">创建新密钥</button>
        </view>
        <view v-if="biometricRevokePending" class="setting-item">
          <view class="item-info"><text class="item-desc">已关闭，授权撤销待同步</text></view>
          <button class="retry-btn" :disabled="biometricBusy" @click="syncBiometricRevocations">同步撤销</button>
        </view>
        <!-- #endif -->

        <view class="setting-item">
          <ManifestIcon class="item-icon" id="wechat" size="44rpx" />
          <view class="item-info">
            <view class="item-heading">
              <text class="item-title">微信绑定</text>
              <text class="status-tag" :class="{ bound: wechatSettingsLoaded && wechatBound }">{{ wechatStatus }}</text>
            </view>
            <text class="item-desc">{{ wechatBindingDescription }}</text>
          </view>
          <button v-if="wechatSettingsError" class="retry-btn" @click="loadWechatSettings">重试</button>
          <!-- #ifdef MP-WEIXIN -->
          <button v-else-if="wechatSettingsLoaded && !wechatBound" class="retry-btn" :disabled="wechatBindBusy" @click="bindWechatAccount">{{ wechatBindBusy ? '绑定中…' : '绑定微信' }}</button>
          <!-- #endif -->
        </view>

        <!-- #ifdef MP-WEIXIN -->
        <view class="setting-item">
          <ManifestIcon class="item-icon" id="account_management" size="44rpx" />
          <view class="item-info">
            <text class="item-title">允许其他微信登录</text>
            <text class="item-desc">{{ wechatSettingsDescription }}</text>
          </view>
          <switch class="login-switch" :checked="allowOtherWechatLogin" :disabled="wechatSettingsBusy || !wechatSettingsLoaded || !wechatCanManage" :color="isDarkTheme ? '#5B8DEE' : '#059669'" aria-label="允许其他微信登录" @change="toggleWechatSharing" />
        </view>
        <!-- #endif -->
        <!-- #ifndef MP-WEIXIN -->
        <view v-if="wechatSettingsLoaded && wechatBound" class="section-note">微信登录权限请在分投侠小程序中，使用绑定的微信管理。</view>
        <!-- #endif -->
      </view>

      <view class="settings-section"><MfaSecurity ref="mfaSecurity" :dark="isDarkTheme" :user="profile" :prompt-owner="biometricPromptOwner" @changed="loadProfile().then(loadBiometric)" /></view>

      <view class="settings-section">
        <view class="section-title login-section-header">
          <text v-if="recentLogin">上一次登录</text>
          <text v-else-if="loginHistoryOpen">登录记录</text>
          <button class="login-history-link" :aria-expanded="loginHistoryOpen" @click="toggleLoginHistory">{{ loginHistoryOpen ? '收起' : '查看登录记录' }}</button>
        </view>
        <view v-if="recentLogin" class="setting-item">
          <view class="item-info">
            <text class="item-title">{{ recentLogin.location || '地区暂未获取' }}<text v-if="recentLogin.location" class="region-hint"> · IP 估算</text></text>
            <text class="item-desc">{{ formatLoginTime(recentLogin.loggedInAt) }} · {{ loginMethodLabel(recentLogin.method) }}</text>
            <text v-if="recentLogin.deviceLabel" class="item-desc">登录设备 · {{ recentLogin.deviceLabel }}</text>
          </view>
        </view>
        <view v-if="loginHistoryOpen" class="login-history">
          <view v-if="loginHistoryLoading || loginHistoryError || !loginHistory.length" class="setting-item">
            <text class="item-info login-history-status">{{ loginHistoryLoading ? '正在加载…' : loginHistoryError ? '暂未获取到登录记录' : '暂无登录记录' }}</text>
            <button v-if="loginHistoryError" class="retry-btn" @click="loadLoginHistory">重试</button>
          </view>
          <view v-for="(login, index) in loginHistory" :key="login.loginId" class="setting-item">
            <view class="item-info">
              <view class="item-heading">
                <text class="item-title">{{ formatLoginTime(login.loggedInAt) }}</text>
                <text v-if="index === 0" class="region-hint">最近一次</text>
              </view>
              <text class="item-desc">{{ loginMethodLabel(login.method) }}{{ login.deviceLabel ? ' · ' + login.deviceLabel : '' }}</text>
              <text class="item-desc">{{ login.location ? login.location + ' · IP 估算' : '地区暂未获取' }}</text>
            </view>
          </view>
        </view>
      </view>

      <view class="security-note">
        <text class="note-title">让账号始终由您掌握</text>
        <text class="note-text">请妥善保管登录密码，勿向他人透露。</text>
      </view>
    </view>
  </view>
</template>

<script setup>
import { computed, ref } from 'vue'
import { onShow, onHide } from '@dcloudio/uni-app'
import ManifestIcon from '@/components/ManifestIcon.vue'
import MfaSecurity from '@/components/account/MfaSecurity.vue'
const mfaSecurity = ref(null)
import { getUserProfile, getWechatLoginSettings, getPreviousLogin, getLoginHistory, sendPhoneSms, bindPhone } from '@/api/user'
import { ThemeManager } from '@/utils/theme.js'
import { getAvatarUrl } from '@/utils/avatar-handler.js'
import { getManifestIconPath } from '@/utils/manifest-icons.js'
import { baseUrl } from '@/api/settings.js'
// #ifdef APP-PLUS || H5 || MP-WEIXIN
import { onBeforeUnmount } from 'vue'
import { quickLogin as biometricLogin, quickLoginPlatform } from '@/utils/account/quick-login.js'
import { biometricErrorMessage } from '@/utils/account/biometric-login-core.mjs'
// #endif
// #ifdef MP-WEIXIN
import { updateWechatLoginSettings, bindWechat } from '@/api/user'
import { getWechatLoginCode } from '@/utils/account/wechat-login.mjs'
// #endif

const isDarkTheme = ref(ThemeManager.getTheme() === 'dark')

function readCachedProfile() {
  try {
    if (!uni.getStorageSync('token')) return {}
    const cached = uni.getStorageSync('userInfo')
    return cached && typeof cached === 'object' && !Array.isArray(cached) ? cached : {}
  } catch (_) {
    return {}
  }
}

const recentLogin = ref(null)
const loginHistory = ref([])
const loginHistoryOpen = ref(false)
const loginHistoryLoading = ref(false)
const loginHistoryError = ref(false)
let loginHistoryRequest = 0

function formatLoginTime(loggedInAt) {
  const date = new Date(loggedInAt)
  if (!Number.isFinite(date.getTime())) return ''
  const pad = value => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function loginMethodLabel(method) {
  return { password: '密码登录', 'wechat-password': '微信密码登录', wechat: '微信登录', biometric: '指纹或面容登录', passkey: '通行密钥登录', soter: '微信指纹或面容登录', qr: '扫码登录', mfa: '双因素验证登录' }[method] || '账号登录'
}

async function loadLoginHistory() {
  const token = uni.getStorageSync('token')
  if (!token) return
  const request = ++loginHistoryRequest
  const isCurrent = () => request === loginHistoryRequest && token === uni.getStorageSync('token')
  loginHistoryError.value = false
  loginHistoryLoading.value = true
  try {
    const result = await getLoginHistory()
    if (!isCurrent()) return
    if (result.code === 0 && Array.isArray(result.data)) loginHistory.value = result.data
    else loginHistoryError.value = true
  } catch (_) {
    if (isCurrent()) loginHistoryError.value = true
  } finally {
    if (isCurrent()) loginHistoryLoading.value = false
  }
}

function closeLoginHistory() {
  loginHistoryRequest++
  loginHistoryOpen.value = false
  loginHistory.value = []
  loginHistoryLoading.value = false
  loginHistoryError.value = false
}

function toggleLoginHistory() {
  if (loginHistoryOpen.value) closeLoginHistory()
  else {
    loginHistoryOpen.value = true
    void loadLoginHistory()
  }
}

async function loadRecentLogin() {
  const token = uni.getStorageSync('token')
  recentLogin.value = null
  try {
    const result = await getPreviousLogin()
    if (token && token === uni.getStorageSync('token') && result.code === 0 && result.data?.loggedInAt) recentLogin.value = result.data
  } catch (_) { /* Optional information must not interfere with account settings. */ }
}

const profile = ref(readCachedProfile())
const phoneBindOpen = ref(false), bindPhoneValue = ref(''), bindSmsCode = ref(''), bindPassword = ref(''), bindChallengeId = ref(''), bindChallengePhone = ref(''), bindBusy = ref(false), bindCountdown = ref(0), bindError = ref('')
let bindTimer
function maskPhone(value) { const phone = String(value || ''); return phone.length === 11 ? `${phone.slice(0, 3)}****${phone.slice(-4)}` : phone }
function togglePhoneBind() {
  phoneBindOpen.value = !phoneBindOpen.value
  if (phoneBindOpen.value && !profile.value.phoneVerified && !bindPhoneValue.value) bindPhoneValue.value = String(profile.value.phone || '')
}
async function sendBindCode() {
  bindError.value = ''
  const phone = bindPhoneValue.value.trim()
  if (!/^1[3-9]\d{9}$/.test(phone)) { bindError.value = '请输入正确的手机号'; return }
  if (bindBusy.value || bindCountdown.value) return
  bindBusy.value = true
  try { const result = await sendPhoneSms(phone, 'bind', { needAuth: true }); if (!result?.data?.challengeId) throw new Error(result?.msg || '短信服务暂不可用，请稍后重试'); bindChallengeId.value = result.data.challengeId; bindChallengePhone.value = phone; bindCountdown.value = 60; bindTimer = setInterval(() => { bindCountdown.value--; if (bindCountdown.value <= 0) clearInterval(bindTimer) }, 1000) }
  catch (error) { bindError.value = error?.msg || error?.message || '短信服务暂不可用，请稍后重试' }
  finally { bindBusy.value = false }
}
async function submitPhoneBind() {
  if (bindBusy.value) return
  bindError.value = ''
  const phone = bindPhoneValue.value.trim()
  const smsCode = bindSmsCode.value.trim()
  if (!/^1[3-9]\d{9}$/.test(phone)) { bindError.value = '请输入正确的手机号'; return }
  if (!bindChallengeId.value) { bindError.value = '请先在此页面获取短信验证码'; return }
  if (phone !== bindChallengePhone.value) { bindError.value = '手机号已更改，请重新获取验证码'; return }
  if (!smsCode) { bindError.value = '请输入短信验证码'; return }
  if (!bindPassword.value) { bindError.value = '请输入当前登录密码'; return }
  bindBusy.value = true
  try {
    await bindPhone({ phone, smsCode, smsChallengeId: bindChallengeId.value, password: bindPassword.value })
    const wasVerified = profile.value.phoneVerified
    profile.value = { ...profile.value, phone, phoneVerified: true }
    bindPhoneValue.value = ''
    bindSmsCode.value = ''
    bindPassword.value = ''
    bindChallengeId.value = ''
    bindChallengePhone.value = ''
    phoneBindOpen.value = false
    uni.showToast({ title: wasVerified ? '手机号已更换' : '手机号已绑定', icon: 'success' })
    await loadProfile()
  }
  catch (error) { bindError.value = (error?.reason || error?.data?.reason) === 'PHONE_ALREADY_BOUND' ? '该手机号已绑定其他账号，请登录已有账号' : error?.msg || error?.message || '绑定失败，请稍后重试' }
  finally { bindBusy.value = false }
}
// #ifdef APP-PLUS || H5 || MP-WEIXIN
const biometricState = ref(biometricLogin.state(profile.value.id))
const biometricSupport = ref({ supported: false, enrolled: false })
const biometricLabel = ref('指纹或面容登录')
const biometricBusy = ref(false)
const biometricSwitchVersion = ref(0)
let biometricActive = true, biometricGeneration = 0
const biometricPromptOwner = {}
let biometricPage = null
const isBiometricPageCurrent = () => !biometricPage || getCurrentPages().slice(-1)[0] === biometricPage
const biometricBound = computed(() => Boolean(biometricState.value.credentialId) && String(biometricState.value.userId) === String(profile.value.id))
const biometricRevokePending = computed(() => Boolean(biometricLogin.syncRevocations) && (biometricState.value.pendingRevocations || []).some(item => String(item.userId) === String(profile.value.id)))
const biometricDescription = computed(() => {
  if (biometricBusy.value) return '正在处理…'
  if (biometricState.value.enrollmentError === 'reauth_required') return '请重新登录后授权'
  if (biometricState.value.enrollmentError === 'unsupported') return '当前微信暂不支持授权'
  if (biometricState.value.enrollmentError) return '授权未保存，请重试'
  if (!biometricSupport.value.supported) return quickLoginPlatform === 'web' ? '当前浏览器暂不支持' : '当前设备暂不支持'
  if (!biometricSupport.value.enrolled) return '请先在系统设置中录入指纹或面容'
  if (!biometricState.value.enabled) return '已关闭'
  return biometricBound.value ? '登录时优先验证' : '待完成授权'
})
async function loadBiometric() {
  const generation = biometricGeneration
  biometricState.value = biometricLogin.state(profile.value.id)
  const support = await biometricLogin.capability()
  if (!biometricActive || generation !== biometricGeneration) return
  biometricState.value = biometricLogin.state(profile.value.id)
  biometricSupport.value = support
  biometricLabel.value = support.label || '指纹或面容登录'
  if (biometricRevokePending.value && biometricLogin.syncRevocations) void syncBiometricRevocations(false)
}
async function toggleBiometric(event, options = {}) {
  if (biometricBusy.value || !profile.value.id) return
  const generation = biometricGeneration
  const isActive = () => biometricActive && biometricGeneration === generation && isBiometricPageCurrent()
  biometricBusy.value = true
  try {
    const result = await biometricLogin.setEnabled(event.detail.value, uni.getStorageSync('token'), profile.value, isActive, { ...options, owner: biometricPromptOwner })
    if (isActive()) uni.showToast({ title: result?.revocationPending ? '本机已关闭，授权撤销待同步' : event.detail.value ? '快捷登录已开启' : '快捷登录已关闭', icon: 'none' })
  } catch (error) {
    const message = biometricErrorMessage(error)
    if (message && isActive()) uni.showToast({ title: message, icon: 'none' })
  } finally {
    biometricState.value = biometricLogin.state(profile.value.id)
    biometricSwitchVersion.value++
    biometricBusy.value = false
  }
}
function enableBiometric() { return toggleBiometric({ detail: { value: true } }) }
function createNewPasskey() { return toggleBiometric({ detail: { value: true } }, { forceCreate: true }) }
async function syncBiometricRevocations(notify = true) {
  if (biometricBusy.value || !biometricLogin.syncRevocations) return
  biometricBusy.value = true
  try {
    const result = await biometricLogin.syncRevocations(uni.getStorageSync('token'), profile.value.id)
    if (notify && biometricActive) uni.showToast({ title: result?.revocationPending ? '暂未同步成功，请稍后重试' : '授权已撤销', icon: 'none' })
  } finally { biometricState.value = biometricLogin.state(profile.value.id); biometricBusy.value = false }
}
function stopBiometric() { biometricActive = false; biometricGeneration++; biometricLogin.cancel() }
onBeforeUnmount(stopBiometric)
onHide(() => { if (!isBiometricPageCurrent() || !biometricLogin.suspendSystemAuthentication?.(biometricPromptOwner)) stopBiometric() })
// #endif
const username = computed(() => profile.value.username || '')
const avatarFailed = ref(false)
const avatarUrl = computed(() => typeof profile.value.avatar === 'string' && profile.value.avatar
  ? getAvatarUrl(profile.value.avatar, baseUrl)
  : getManifestIconPath('profile_user'))
const profileLoading = ref(false)
const profileError = ref(false)
const wechatBound = ref(false)
const allowOtherWechatLogin = ref(false)
const wechatCanManage = ref(false)
const wechatSettingsLoaded = ref(false)
const wechatSettingsBusy = ref(false)
const wechatSettingsError = ref(false)
// #ifdef MP-WEIXIN
const wechatBindBusy = ref(false)
async function bindWechatAccount() {
  if (!wechatSettingsLoaded.value || wechatBound.value || wechatBindBusy.value) return
  wechatBindBusy.value = true
  try {
    const result = await bindWechat({ wechatCode: await getWechatLoginCode(uni) }, uni.getStorageSync('token'))
    if (result.code !== 0) throw new Error(result.msg || '绑定失败，请重试')
    uni.showToast({ title: '微信已绑定', icon: 'success' })
    await loadWechatSettings()
  } catch (error) { uni.showToast({ title: error?.msg || error?.message || '微信绑定未完成，请重试', icon: 'none' }) }
  finally { wechatBindBusy.value = false }
}
// #endif
const wechatStatus = computed(() => {
  if (!wechatSettingsLoaded.value) return wechatSettingsError.value ? '获取失败' : '正在加载'
  return wechatBound.value ? '已绑定' : '未绑定'
})
const wechatBindingDescription = computed(() => {
  if (!wechatSettingsLoaded.value) return wechatSettingsError.value ? '暂时无法获取绑定状态，请重试' : '正在获取微信绑定状态…'
  return wechatBound.value ? '已关联微信，可在小程序中登录此账号' : '可在分投侠小程序登录此账号，按提示完成绑定'
})
const wechatSettingsDescription = computed(() => {
  if (wechatSettingsBusy.value) return '正在同步登录权限…'
  if (!wechatSettingsLoaded.value) return '获取微信登录设置后可查看'
  if (!wechatBound.value) return '绑定微信后，可管理其他微信的登录权限'
  if (!wechatCanManage.value) return '仅绑定的微信可修改，请使用绑定的微信登录'
  return allowOtherWechatLogin.value ? '已开启；其他微信可使用密码登录，每次登录发送官方提醒' : '已关闭；其他微信无法登录此账号'
})

async function loadProfile() {
  if (profileLoading.value) return
  const token = uni.getStorageSync('token')
  profileLoading.value = true
  profileError.value = false
  try {
    const result = await getUserProfile()
    if (token !== uni.getStorageSync('token')) return
    if (result.code !== 0 || !result.data?.username) throw new Error('账号获取失败')
    profile.value = result.data
    avatarFailed.value = false
    try {
      const cached = readCachedProfile()
      const sameAccount = !cached.id || cached.id === result.data.id
      uni.setStorageSync('userInfo', {
        ...(sameAccount ? cached : {}),
        id: result.data.id,
        username: result.data.username,
        avatar: result.data.avatar || '',
        phone: result.data.phone || '',
        phoneVerified: result.data.phoneVerified === true
      })
    } catch (_) {}
  } catch (_) {
    profileError.value = true
  } finally {
    profileLoading.value = false
  }
}

async function loadWechatSettings() {
  if (wechatSettingsBusy.value) return
  wechatSettingsBusy.value = true
  wechatSettingsError.value = false
  wechatSettingsLoaded.value = false
  try {
    const result = await getWechatLoginSettings()
    if (result.code !== 0 || typeof result.data?.bound !== 'boolean') throw new Error('绑定状态获取失败')
    wechatBound.value = result.data.bound
    allowOtherWechatLogin.value = result.data.allowOtherWechatLogin === true
    wechatCanManage.value = result.data.canManage === true
    wechatSettingsLoaded.value = true
  } catch (_) {
    wechatSettingsError.value = true
  } finally {
    wechatSettingsBusy.value = false
  }
}

// #ifdef MP-WEIXIN
async function toggleWechatSharing(event) {
  if (wechatSettingsBusy.value || !wechatSettingsLoaded.value || !wechatCanManage.value) return
  const previousValue = allowOtherWechatLogin.value
  allowOtherWechatLogin.value = event.detail.value
  wechatSettingsBusy.value = true
  try {
    const result = await updateWechatLoginSettings(event.detail.value)
    if (result.code !== 0 || typeof result.data?.allowOtherWechatLogin !== 'boolean') throw new Error(result.msg || '更新失败，请重试')
    allowOtherWechatLogin.value = result.data.allowOtherWechatLogin
    uni.showToast({ title: '登录权限已更新', icon: 'success' })
  } catch (error) {
    allowOtherWechatLogin.value = previousValue
    uni.showToast({ title: error.msg || error.message || '更新失败，请重试', icon: 'none' })
  } finally {
    wechatSettingsBusy.value = false
  }
}
// #endif

function goChangePassword() {
  uni.navigateTo({ url: isDarkTheme.value ? '/pages-dark/change-password/change-password' : '/pages/change-password/change-password' })
}

function goEditUsername() {
  uni.navigateTo({ url: '/pages-nonTheme/edit-profile' })
}

function goBack() {
  if (getCurrentPages().length > 1) uni.navigateBack()
  else uni.redirectTo({ url: '/pages-nonTheme/settings' })
}

onHide(closeLoginHistory)

onShow(() => {
  isDarkTheme.value = ThemeManager.getTheme() === 'dark'
  profile.value = readCachedProfile()
  avatarFailed.value = false
  loadWechatSettings()
  void mfaSecurity.value?.reload()
  void loadRecentLogin()
  // #ifdef APP-PLUS || H5 || MP-WEIXIN
  biometricActive = true
  biometricPage = getCurrentPages().slice(-1)[0]
  biometricLogin.resumeSystemAuthentication?.(biometricPromptOwner)
  void loadProfile().then(() => { if (biometricActive) void loadBiometric() })
  // #endif
  // #ifndef APP-PLUS || H5 || MP-WEIXIN
  void loadProfile()
  // #endif
})
</script>

<style scoped>
.security-page {
  --accent: #059669;
  --text: #1f2937;
  --muted: #6b7280;
  --card: rgba(255, 255, 255, 0.92);
  --line: rgba(5, 150, 105, 0.09);
  --tint: rgba(5, 150, 105, 0.07);
  min-height: 100vh;
  background: linear-gradient(180deg, #f0fdf4 0%, #f5f7fa 38%, #f0f9ff 100%);
  color: var(--text);
}
.security-page.dark-theme {
  --accent: #8ab0ff;
  --text: #e0e0ee;
  --muted: #a0a0c0;
  --card: rgba(30, 30, 50, 0.9);
  --line: rgba(139, 170, 235, 0.14);
  --tint: rgba(91, 141, 238, 0.12);
  background: linear-gradient(135deg, #1a1a3e 0%, #15213a 30%, #1e2a5f 70%, #2d1b4e 100%);
}
.page-header { position: relative; z-index: 10; padding: 40rpx 30rpx 30rpx; margin-bottom: 20rpx; background: linear-gradient(135deg, #059669, #047857); color: #fff; box-shadow: 0 4rpx 12rpx rgba(0, 0, 0, 0.1); }
.dark-theme .page-header { background: linear-gradient(135deg, #1a1a3e, #16213e); }
.nav-bar { display: flex; align-items: center; justify-content: center; min-height: 72rpx; margin-top: 20rpx; }
.back-btn { position: fixed; top: 65rpx; left: 25rpx; z-index: 100; width: 80rpx; height: 80rpx; display: flex; align-items: center; justify-content: center; border-radius: 50%; background: rgba(255, 255, 255, 0.9); backdrop-filter: blur(10px); box-shadow: 0 4rpx 12rpx rgba(0, 0, 0, 0.1); }
.back-btn:active { transform: scale(0.9); }
.dark-theme .back-btn { background: rgba(137, 136, 136, 0.503); border: 2px solid rgba(255, 255, 255, 0.156); }
.page-title { display: flex; align-items: center; gap: 12rpx; font-size: 40rpx; line-height: 1.4; font-weight: 700; }
.dark-theme .page-title { color: #e0e0e0; }
.page-content { max-width: 900rpx; margin: 0 auto; padding: 32rpx 24rpx calc(48rpx + env(safe-area-inset-bottom)); }
.account-card, .settings-section { background: var(--card); border: 1rpx solid var(--line); border-radius: 20rpx; box-shadow: 0 4rpx 16rpx rgba(0, 0, 0, 0.04); margin-bottom: 28rpx; overflow: hidden; }
.account-card { display: flex; align-items: center; padding: 32rpx 24rpx; }
.account-icon { display: flex; align-items: center; justify-content: center; width: 104rpx; height: 104rpx; border-radius: 50%; overflow: hidden; background: var(--tint); margin-right: 24rpx; flex-shrink: 0; }
.account-avatar { display: block; width: 100%; height: 100%; }
.account-info, .item-info { flex: 1; min-width: 0; }
.account-label { display: block; color: var(--muted); font-size: 24rpx; }
.account-name { display: block; font-size: 34rpx; font-weight: 700; margin: 8rpx 0; overflow-wrap: anywhere; word-break: break-all; }
.account-hint { display: block; color: var(--muted); font-size: 22rpx; line-height: 1.6; }
.section-title { display: block; padding: 22rpx 24rpx 18rpx; color: var(--accent); font-size: 26rpx; font-weight: 600; border-bottom: 1rpx solid var(--line); }
.login-section-header { display: flex; align-items: center; justify-content: space-between; padding-top: 8rpx; padding-bottom: 8rpx; }
.login-history-link { margin: 0 0 0 auto; padding: 0; color: var(--accent); background: transparent; border-radius: 0; font-size: 24rpx; line-height: 64rpx; }
.login-history-link::after { border: 0; }
.login-history { background: var(--tint); }
.login-history-status { color: var(--muted); font-size: 24rpx; }
.setting-item { display: flex; align-items: center; padding: 28rpx 24rpx; border-bottom: 1rpx solid var(--line); }
.setting-item:last-child { border-bottom: 0; }
.actionable:active { background: var(--tint); }
.item-icon { margin-right: 20rpx; flex-shrink: 0; }
.item-title { display: block; font-size: 28rpx; font-weight: 500; line-height: 1.5; }
.item-desc { display: block; margin-top: 8rpx; font-size: 24rpx; line-height: 1.65; color: var(--muted); }
.region-hint { color: var(--muted); font-size: 22rpx; font-weight: 400; }
.item-arrow { margin-left: 16rpx; opacity: 0.6; flex-shrink: 0; }
.item-heading { display: flex; align-items: center; flex-wrap: wrap; gap: 12rpx; }
.status-tag { padding: 2rpx 12rpx; border-radius: 8rpx; background: var(--tint); color: var(--muted); font-size: 22rpx; line-height: 1.6; }
.status-tag.bound { color: var(--accent); }
.retry-btn { flex-shrink: 0; margin: 0 0 0 16rpx; padding: 0 20rpx; background: var(--tint); color: var(--accent); font-size: 24rpx; line-height: 2.5; border-radius: 12rpx; }
.retry-btn::after { border: 0; }
.login-switch { flex-shrink: 0; margin-left: 16rpx; transform: scale(0.8); transform-origin: right center; }
.section-note { padding: 20rpx 24rpx; font-size: 23rpx; color: var(--muted); line-height: 1.7; background: var(--tint); }
.security-note { padding: 12rpx 24rpx; text-align: center; }
.note-title { display: block; font-size: 24rpx; color: var(--muted); }
.note-text { display: block; margin-top: 10rpx; font-size: 22rpx; color: var(--muted); line-height: 1.7; }
.phone-bind-form { padding: 0 24rpx 24rpx; }
.phone-field { box-sizing:border-box; width:100%; height:78rpx; padding:0 18rpx; margin:0 0 14rpx; border:1rpx solid var(--line); border-radius:12rpx; background:var(--tint); color:var(--text); font-size:26rpx; }
.phone-code-row { display:flex; align-items:center; gap:12rpx; }
.phone-code-row .phone-field { flex:1; min-width:0; }
.phone-bind-error { display:block; margin:0 0 12rpx; color:#dc2626; font-size:24rpx; }
.phone-bind-submit { width:100%; background:var(--accent); color:white; font-size:26rpx; border-radius:12rpx; }
.phone-bind-submit::after { border:0; }
</style>
