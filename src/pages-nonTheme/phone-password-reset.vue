<template>
  <view class="reset-page" :class="{ 'reset-dark': isDark }">
    <view class="reset-hero">
      <view class="hero-orb hero-orb-left" aria-hidden="true"></view>
      <view class="hero-orb hero-orb-right" aria-hidden="true"></view>
      <view class="reset-top">
        <view class="reset-brand">
          <view class="brand-logo"><image class="brand-mascot" src="/static/person.webp.png" mode="aspectFit" /></view>
          <text class="brand-name">分投侠</text>
        </view>
        <button class="back-link" aria-label="返回登录" :disabled="submitting || completed" @click="goBack">
          <view class="back-chevron" aria-hidden="true"></view>
        </button>
      </view>
    </view>

    <view class="stage-orb stage-blue" aria-hidden="true"></view>
    <view class="stage-orb stage-green" aria-hidden="true"></view>
    <view class="stage-orb stage-yellow" aria-hidden="true"></view>

    <view class="reset-card">
      <view class="card-heading">
        <text class="title">找回密码</text>
        <text class="intro">用账号已绑定的手机号设置新密码。</text>
      </view>

      <form @submit="submit">
        <view class="reset-fields">
          <view class="form-group">
            <view class="field-label"><ManifestIcon id="device_connect" size="17px" /><text>手机号</text></view>
            <view class="input-wrap" :class="{ 'input-error': errorField === 'phone' }">
              <input v-model="phone" class="field-input" type="number" maxlength="11" placeholder="请输入已绑定的手机号"
                placeholder-class="field-placeholder" aria-label="手机号" :focus="focusedField === 'phone'"
                :disabled="submitting || completed" @input="clearError('phone')" />
            </view>
            <text v-if="errorField === 'phone'" class="field-error" role="alert">{{ error }}</text>
          </view>

          <view class="form-group">
            <view class="field-label"><ManifestIcon id="shield_captcha" size="17px" /><text>短信验证码</text></view>
            <view class="code-row">
              <view class="input-wrap" :class="{ 'input-error': errorField === 'code' }">
                <input v-model="smsCode" class="field-input" type="number" maxlength="6" placeholder="输入 6 位验证码"
                  placeholder-class="field-placeholder" aria-label="短信验证码" :focus="focusedField === 'code'" confirm-type="next"
                  :disabled="submitting || completed" @input="clearError('code')" @confirm="focusField('password')" />
              </view>
              <button class="send-code" :disabled="busy || countdown > 0 || submitting || completed" @click.stop="sendCode">
                {{ busy ? '发送中…' : countdown ? countdown + ' 秒后重发' : '获取验证码' }}
              </button>
            </view>
            <text v-if="errorField === 'code'" class="field-error" role="alert">{{ error }}</text>
            <text v-else-if="challengeId" class="field-note" role="status">请查收短信，验证码 5 分钟内有效。</text>
          </view>

          <view class="password-fields">
            <view class="form-group">
              <view class="field-label"><ManifestIcon id="password" size="17px" /><text>新密码</text></view>
              <view class="input-wrap" :class="{ 'input-error': errorField === 'password' }">
                <input v-model="newPassword" class="field-input" type="text" :password="!showPassword" maxlength="64" placeholder="至少 6 位"
                  placeholder-class="field-placeholder" aria-label="新密码" :focus="focusedField === 'password'" confirm-type="next"
                  :disabled="submitting || completed" @input="clearError('password')" @confirm="focusField('confirm')" />
                <button class="password-toggle" :aria-label="showPassword ? '隐藏新密码' : '显示新密码'" @click.stop="showPassword = !showPassword">
                  <ManifestIcon :id="showPassword ? 'visibility_off' : 'visibility'" size="19px" />
                </button>
              </view>
              <text v-if="errorField === 'password'" class="field-error" role="alert">{{ error }}</text>
            </view>

            <view class="form-group">
              <view class="field-label"><ManifestIcon id="password" size="17px" /><text>确认新密码</text></view>
              <view class="input-wrap" :class="{ 'input-error': errorField === 'confirm' }">
                <input v-model="confirmPassword" class="field-input" type="text" :password="!showConfirmPassword" maxlength="64" placeholder="再次输入新密码"
                  placeholder-class="field-placeholder" aria-label="确认新密码" :focus="focusedField === 'confirm'" confirm-type="done"
                  :disabled="submitting || completed" @input="clearError('confirm')" @confirm="submit" />
                <button class="password-toggle" :aria-label="showConfirmPassword ? '隐藏确认密码' : '显示确认密码'" @click.stop="showConfirmPassword = !showConfirmPassword">
                  <ManifestIcon :id="showConfirmPassword ? 'visibility_off' : 'visibility'" size="19px" />
                </button>
              </view>
              <text v-if="errorField === 'confirm'" class="field-error" role="alert">{{ error }}</text>
            </view>
          </view>

          <text v-if="errorField === 'submit'" class="submit-error" role="alert">{{ error }}</text>
          <button class="reset-submit" form-type="submit" :disabled="busy || submitting || completed">
            <ManifestIcon v-if="!submitting" :id="completed ? 'confirm' : 'submit_action'" size="19px" />
            <text>{{ completed ? '密码已重设' : submitting ? '正在重设…' : '重设密码' }}</text>
          </button>
        </view>
      </form>
    </view>
  </view>
</template>

<script setup>
import { nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { sendPhoneSms, resetPasswordByPhone } from '@/api/user'
import ManifestIcon from '@/components/ManifestIcon.vue'
import { ThemeManager } from '@/utils/theme.js'

const isDark = ref(false)
const phone = ref('')
const smsCode = ref('')
const newPassword = ref('')
const confirmPassword = ref('')
const showPassword = ref(false)
const showConfirmPassword = ref(false)
const focusedField = ref('')
const errorField = ref('')
const error = ref('')
const challengeId = ref('')
const challengePhone = ref('')
const busy = ref(false)
const submitting = ref(false)
const completed = ref(false)
const countdown = ref(0)
let timer
let returnTimer
let disposed = false

onLoad(({ theme } = {}) => { isDark.value = (theme || ThemeManager.getTheme()) === 'dark' })
onBeforeUnmount(() => {
  disposed = true
  clearInterval(timer)
  clearTimeout(returnTimer)
})

watch(phone, value => {
  if (!challengeId.value || value.trim() === challengePhone.value) return
  challengeId.value = ''
  challengePhone.value = ''
  smsCode.value = ''
  clearError('code')
})

function focusField(field) {
  focusedField.value = ''
  nextTick(() => { if (!disposed) focusedField.value = field })
}

function showError(field, message, focus = false) {
  errorField.value = field
  error.value = message
  if (focus) focusField(field)
}

function clearError(field) {
  if (field && errorField.value !== field && errorField.value !== 'submit') return
  errorField.value = ''
  error.value = ''
}

function loginUrl() {
  return isDark.value ? '/pages-dark/index/index' : '/pages/index/index'
}

function goBack() {
  if (submitting.value || completed.value) return
  if (getCurrentPages().length > 1) uni.navigateBack()
  else uni.redirectTo({ url: loginUrl() })
}

async function sendCode() {
  if (busy.value || countdown.value || submitting.value || completed.value) return
  const value = phone.value.trim()
  clearError()
  if (!/^1[3-9]\d{9}$/.test(value)) return showError('phone', '请输入正确的手机号。', true)
  busy.value = true
  try {
    const res = await sendPhoneSms(value, 'reset')
    if (disposed) return
    if (!res?.data?.challengeId) throw new Error(res?.msg || '短信服务暂不可用，请稍后重试')
    countdown.value = 60
    timer = setInterval(() => {
      countdown.value--
      if (countdown.value <= 0) clearInterval(timer)
    }, 1000)
    if (phone.value.trim() !== value) return
    challengeId.value = res.data.challengeId
    challengePhone.value = value
    smsCode.value = ''
    focusField('code')
  } catch (e) {
    if (!disposed) showError('code', e?.msg || e?.message || '短信服务暂不可用，请稍后重试')
  } finally {
    if (!disposed) busy.value = false
  }
}

async function submit() {
  if (busy.value || submitting.value || completed.value) return
  clearError()
  const value = phone.value.trim()
  const code = smsCode.value.trim()
  if (!/^1[3-9]\d{9}$/.test(value)) return showError('phone', '请输入正确的手机号。', true)
  if (!challengeId.value || value !== challengePhone.value) return showError('code', '请先为当前手机号获取验证码。')
  if (!/^\d{6}$/.test(code)) return showError('code', '请输入 6 位短信验证码。', true)
  if (newPassword.value.length < 6) return showError('password', '新密码至少需要 6 位。', true)
  if (newPassword.value !== confirmPassword.value) return showError('confirm', '两次输入的新密码不一致。', true)
  submitting.value = true
  try {
    await resetPasswordByPhone({ phone: value, smsCode: code, smsChallengeId: challengeId.value, newPassword: newPassword.value })
    if (disposed) return
    completed.value = true
    uni.removeStorageSync('token')
    uni.removeStorageSync('isAdmin')
    uni.removeStorageSync('savedUser')
    uni.setStorageSync('autoLogin', false)
    uni.showToast({ title: '密码已重设，请登录', icon: 'success' })
    returnTimer = setTimeout(() => uni.reLaunch({ url: loginUrl() }), 700)
  } catch (e) {
    if (!disposed) {
      const reason = e?.reason || e?.data?.reason
      const message = e?.msg || e?.message || '重设失败，请稍后重试'
      if (reason === 'INVALID_CODE' || reason === 'CHALLENGE_EXPIRED') showError('code', message)
      else showError('submit', message)
    }
  } finally {
    if (!disposed) submitting.value = false
  }
}
</script>

<style scoped>
.reset-page {
  --page-bg: #f4f9f7;
  --card-bg: #ffffffc9;
  --card-wash: #d4f4ea80;
  --card-edge: #ffffffdc;
  --ink: #172d2a;
  --muted: #536b68;
  --border: #d9e6df;
  --input-bg: #f7f8fb;
  --tint: #e6f7ef;
  --accent: #08745b;
  --focus: #219679;
  --error: #ac303d;
  --shadow: #12493a17;
  position: relative;
  min-height: 100vh;
  box-sizing: border-box;
  padding-bottom: calc(28px + env(safe-area-inset-bottom));
  overflow: hidden;
  background: radial-gradient(ellipse at 0 62%, #e3f7ff, transparent 49%), var(--page-bg);
  color: var(--ink);
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Microsoft YaHei', sans-serif;
}
.reset-dark {
  --page-bg: #111d2b;
  --card-bg: #142631ee;
  --card-wash: #225f4d59;
  --card-edge: #5fa58e66;
  --ink: #eff9f6;
  --muted: #a9c2c4;
  --border: #35515a;
  --input-bg: #132831;
  --tint: #23483f;
  --accent: #8ae6c6;
  --focus: #61c3a6;
  --error: #ff9dab;
  --shadow: #08131975;
  background: radial-gradient(ellipse at 10% 65%, #193b4a, transparent 55%), radial-gradient(ellipse at 96% 85%, #242d4a, transparent 52%), var(--page-bg);
}
.reset-hero {
  position: relative;
  box-sizing: content-box;
  height: 144px;
  padding-top: var(--status-bar-height, 0px);
  overflow: hidden;
  background: radial-gradient(ellipse at 40% 15%, #40dcb7a6, transparent 52%), linear-gradient(120deg, #03b98b, #008262);
}
.reset-dark .reset-hero {
  background: radial-gradient(ellipse at 28% -16%, #37b68c64, transparent 64%), linear-gradient(118deg, #175d51, #123b38);
}
.hero-orb, .stage-orb {
  position: absolute;
  border-radius: 50%;
  pointer-events: none;
}
.hero-orb { border: 1px solid #ffffff38; background: #ffffff15; }
.hero-orb-left { width: 190px; height: 190px; top: 56px; left: -32px; }
.hero-orb-right { width: 280px; height: 280px; top: -155px; right: 9%; }
.stage-blue { width: 190px; height: 190px; top: 29%; left: -58px; background: #dce9ff; }
.stage-green { width: 156px; height: 156px; bottom: -62px; left: 9%; background: #ccf0df; }
.stage-yellow { width: 234px; height: 234px; right: -90px; bottom: 10%; background: #faf2d2; }
.reset-dark .stage-orb { opacity: .1; }
.reset-top, .reset-card {
  width: calc(100% - 32px);
  max-width: 512px;
  box-sizing: border-box;
  margin-left: auto;
  margin-right: auto;
}
.reset-top { position: relative; padding-top: 24px; }
.reset-brand { display: flex; align-items: center; justify-content: center; gap: 13px; color: #fff; }
.brand-logo {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 62px;
  height: 62px;
  box-sizing: border-box;
  border: 1px solid #ffffff80;
  border-radius: 17px;
  background: #ffffff24;
  box-shadow: inset 0 0 22px #ffffff18;
}
.brand-mascot { width: 55px; height: 55px; }
.brand-name { font-size: 26px; font-weight: 750; line-height: 1.3; }
.back-link {
  position: absolute;
  top: 28px;
  left: 0;
  display: flex;
  width: 44px;
  height: 44px;
  align-items: center;
  justify-content: center;
  padding: 0;
  margin: 0;
  border: 1px solid #ffffff54;
  border-radius: 14px;
  color: #fff;
  background: #ffffff20;
}
.back-chevron {
  width: 8px;
  height: 8px;
  margin-left: 3px;
  border-left: 2px solid currentColor;
  border-bottom: 2px solid currentColor;
  transform: rotate(45deg);
}
.reset-card {
  position: relative;
  margin-top: -24px;
  padding: 25px 30px 28px;
  border: 1px solid var(--card-edge);
  border-radius: 24px;
  background: linear-gradient(180deg, var(--card-wash), transparent 92px), var(--card-bg);
  backdrop-filter: blur(18px);
  box-shadow: 0 16px 40px var(--shadow);
}
.card-heading { margin-bottom: 22px; text-align: center; }
.title { display: block; font-size: 24px; font-weight: 750; line-height: 1.3; }
.intro { display: block; margin-top: 4px; color: var(--muted); font-size: 13px; line-height: 1.55; }
.reset-fields, .password-fields { display: flex; flex-direction: column; gap: 15px; }
.password-fields { border-top: 1px solid var(--border); margin-top: 3px; padding-top: 16px; }
.field-label { display: flex; align-items: center; gap: 6px; margin-bottom: 7px; color: var(--ink); font-size: 14px; font-weight: 600; }
.input-wrap {
  display: flex;
  min-width: 0;
  height: 47px;
  align-items: center;
  box-sizing: border-box;
  border: 1px solid var(--border);
  border-radius: 12px;
  background: var(--input-bg);
  transition: border-color .18s ease, box-shadow .18s ease;
}
.input-wrap:focus-within { border-color: var(--focus); box-shadow: 0 0 0 3px var(--tint); }
.input-wrap.input-error { border-color: var(--error); }
.field-input { flex: 1; width: 100%; min-width: 0; box-sizing: border-box; height: 100%; line-height: 45px; padding: 0 13px; color: var(--ink); font-size: 16px; }
.field-placeholder { color: var(--muted); font-size: 14px; }
.code-row { display: flex; gap: 9px; }
.code-row .input-wrap { flex: 1; }
.send-code, .password-toggle, .reset-submit { box-sizing: border-box; margin: 0; border: 0; }
.send-code {
  flex: 0 0 106px;
  height: 47px;
  padding: 0;
  border-radius: 12px;
  background: var(--tint);
  color: var(--accent);
  line-height: 47px;
  font-size: 13px;
  font-weight: 650;
  white-space: nowrap;
}
.send-code[disabled] { background: var(--input-bg); color: var(--muted); }
.password-toggle { display: flex; align-items: center; justify-content: center; flex: 0 0 43px; height: 45px; padding: 0; background: transparent; }
.field-note, .field-error, .submit-error { display: block; margin-top: 6px; font-size: 13px; line-height: 1.45; }
.field-note { color: var(--muted); }
.field-error, .submit-error { color: var(--error); }
.reset-submit {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  height: 49px;
  margin-top: 4px;
  border-radius: 999px;
  background: linear-gradient(115deg, #07876a, #007459);
  color: #fff;
  line-height: 49px;
  font-size: 16px;
  font-weight: 700;
  box-shadow: 0 6px 16px #086e5532;
}
.reset-submit[disabled] { opacity: .64; color: #fff; background: #08725b; }
.back-link::after, .send-code::after, .password-toggle::after, .reset-submit::after { border: 0; }
.back-link:active, .send-code:active, .password-toggle:active, .reset-submit:active { opacity: .76; }
@media (max-width: 480px) {
  .reset-hero { height: 170px; }
  .reset-brand { flex-direction: column; gap: 6px; }
  .reset-card { padding: 23px 20px 24px; }
  .hero-orb-right { right: -95px; }
}
@media (max-width: 350px) {
  .reset-top, .reset-card { width: calc(100% - 24px); }
  .reset-card { padding-left: 15px; padding-right: 15px; }
  .send-code { flex-basis: 95px; }
}
</style>
