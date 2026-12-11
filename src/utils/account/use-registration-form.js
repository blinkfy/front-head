import { nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { register, sendPhoneSms } from '@/api/user'
import { evaluatePassword } from './password-strength.mjs'
// #ifdef H5 || APP-PLUS
import { useH5RegistrationPolicy } from './use-h5-registration-policy.js'
// #endif
// #ifdef MP-WEIXIN
import { rememberWechatLogin } from './wechat-login.mjs'
import { markWechatProfileCompletion } from './wechat-profile.mjs'
// #endif

export function useRegistrationForm(loginUrl) {
  const username = ref('')
  const password = ref('')
  const confirmPwd = ref('')
  const phone = ref('')
  const smsCode = ref('')
  const smsChallengeId = ref('')
  const smsChallengePhone = ref('')
  const smsBusy = ref(false)
  const smsCountdown = ref(0)
  let smsTimer = null
  let disposed = false
  onBeforeUnmount(() => { disposed = true; if (smsTimer) clearInterval(smsTimer); smsTimer = null })
  const fieldErrors = ref({})
  const focusedField = ref('')
  const isLoading = ref(false)
  const privacyAccepted = ref(false)
  const captchaInput = ref('')
  const captchaHint = ref('')
  const captchaRef = ref(null)
  const webRegistrationAllowed = ref(true)
  const webRegistrationLoading = ref(false)
  const webRegistrationError = ref('')
  let refreshH5RegistrationPolicy = null
  // #ifdef H5 || APP-PLUS
  refreshH5RegistrationPolicy = useH5RegistrationPolicy({
    allowed: webRegistrationAllowed,
    loading: webRegistrationLoading,
    error: webRegistrationError
  })
  // #endif

  const fields = ['username', 'password', 'confirmPwd', 'phone', 'smsCode']
  watch([username, password, confirmPwd, phone, smsCode], (values, previous) => {
    const errors = { ...fieldErrors.value }
    fields.forEach((field, index) => {
      if (values[index] !== previous[index]) delete errors[field]
    })
    fieldErrors.value = errors
  })
  watch(captchaInput, () => { captchaHint.value = '' }, { flush: 'sync' })
  watch(phone, () => {
    if (!smsChallengeId.value || phone.value.trim() === smsChallengePhone.value) return
    smsChallengeId.value = ''
    smsChallengePhone.value = ''
    smsCode.value = ''
  })

  function showError(title) {
    uni.showToast({ title, icon: 'none' })
  }

  function focusField(field) {
    focusedField.value = ''
    nextTick(() => { focusedField.value = field })
  }

  function showFieldError(field, message, toast = message) {
    fieldErrors.value = { [field]: message }
    focusField(field)
    showError(toast)
    return false
  }

  function refreshCaptcha() {
    const captcha = captchaRef.value
    if (typeof captcha?.refresh === 'function') captcha.refresh()
  }

  function handleRegistrationConflict(error) {
    const reason = error?.reason || error?.data?.reason
    if (reason === 'PHONE_ALREADY_BOUND') {
      uni.showModal({
        title: '手机号已绑定',
        content: '该手机号已绑定账号，可以登录已有账号。',
        confirmText: '去登录',
        cancelText: '返回',
        success: result => { if (result.confirm) uni.redirectTo({ url: loginUrl }) }
      })
      return true
    }
    if (['USERNAME_TAKEN', 'USERNAME_RESERVED', 'INVALID_USERNAME'].includes(reason)) {
      showFieldError('username', error.msg || error.message || '请换一个用户名')
      return true
    }
    return false
  }

  function validateAccount() {
    fieldErrors.value = {}
    if (!username.value.trim()) return showFieldError('username', '请输入用户名')
    if (username.value.length > 20) return showFieldError('username', '用户名最多20个字符')
    if (!password.value) return showFieldError('password', '请输入密码')
    if (!confirmPwd.value) return showFieldError('confirmPwd', '请确认密码')
    if (password.value !== confirmPwd.value) return showFieldError('confirmPwd', '两次密码不一致')

    const pwdCheck = evaluatePassword(password.value, { username: username.value })
    if (!pwdCheck.valid) return showFieldError('password', pwdCheck.hint || '密码过于简单', pwdCheck.message)
    if (!/^1[3-9]\d{9}$/.test(phone.value.trim())) return showFieldError('phone', '请输入正确的手机号')
    return true
  }

  async function onRegister() {
    if (isLoading.value || smsBusy.value || !webRegistrationAllowed.value || webRegistrationLoading.value) return
    if (!validateAccount()) return
    if (!smsChallengeId.value || phone.value.trim() !== smsChallengePhone.value) {
      return showFieldError('smsCode', '请先获取短信验证码')
    }
    if (!/^\d{6}$/.test(smsCode.value.trim())) return showFieldError('smsCode', '请输入6位短信验证码')
    // #ifdef APP-PLUS || MP-WEIXIN
    if (!privacyAccepted.value) return showError('请先阅读并同意用户协议与隐私保护指引')
    // #endif

    const submitted = { username: username.value, password: password.value, phone: phone.value.trim(), smsCode: smsCode.value.trim(), smsChallengeId: smsChallengeId.value }
    isLoading.value = true
    try {
      await register(submitted)
      uni.showToast({ title: '注册成功', icon: 'success' })
      let target = loginUrl
      // #ifdef MP-WEIXIN
      markWechatProfileCompletion(uni, submitted.username)
      rememberWechatLogin(uni)
      target += `?username=${encodeURIComponent(submitted.username)}`
      // #endif
      // #ifndef MP-WEIXIN
      uni.setStorageSync('autoLogin', true)
      uni.setStorageSync('savedUser', { username: submitted.username, password: submitted.password })
      // #endif
      setTimeout(() => {
        isLoading.value = false
        uni.redirectTo({ url: target })
      }, 1200)
    } catch (error) {
      if (!handleRegistrationConflict(error)) {
        showError('注册失败: ' + (error?.msg || error?.message || '请重试'))
      }
      console.error('注册失败:', error)
      isLoading.value = false
    }
  }

  async function sendCode() {
    if (smsBusy.value || smsCountdown.value || isLoading.value || !webRegistrationAllowed.value || webRegistrationLoading.value) return
    if (!validateAccount()) return
    if (!captchaInput.value.trim()) {
      captchaHint.value = '请输入图形验证码'
      return showError(captchaHint.value)
    }
    if (!captchaRef.value?.validate?.()) {
      refreshCaptcha()
      captchaHint.value = '图形验证码错误，请重新输入'
      return showError(captchaHint.value)
    }
    // #ifdef APP-PLUS || MP-WEIXIN
    if (!privacyAccepted.value) return showError('请先阅读并同意用户协议与隐私保护指引')
    // #endif

    const value = phone.value.trim()
    smsBusy.value = true
    try {
      const result = await sendPhoneSms(value, 'register', { username: username.value })
      if (disposed) return
      if (result?.code !== 0 || !result.data?.challengeId) throw new Error(result?.msg || '短信服务暂不可用，请稍后重试')
      smsCountdown.value = 60
      smsTimer = setInterval(() => { smsCountdown.value--; if (smsCountdown.value <= 0) { clearInterval(smsTimer); smsTimer = null } }, 1000)
      if (phone.value.trim() !== value) return
      smsChallengeId.value = result.data.challengeId
      smsChallengePhone.value = value
      smsCode.value = ''
      focusField('smsCode')
      uni.showToast({ title: '验证码已发送', icon: 'success' })
    } catch (error) {
      if (!disposed && !handleRegistrationConflict(error)) showError(error?.msg || error?.message || '短信服务暂不可用，请稍后重试')
    }
    finally { if (!disposed) smsBusy.value = false }
  }

  return {
    username, password, confirmPwd, phone, smsCode, smsBusy, smsCountdown, sendCode, fieldErrors, focusedField, focusField, isLoading, privacyAccepted,
    captchaInput, captchaHint, captchaRef, webRegistrationAllowed, webRegistrationLoading,
    webRegistrationError, refreshH5RegistrationPolicy, onRegister
  }
}
