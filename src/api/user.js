import request from './index'
// #ifdef MP-WEIXIN
import { getWechatLoginCode, createWechatPasswordLoginFlow } from '@/utils/account/wechat-login.mjs'
// #endif

export async function register(data) {
  let url = '/api/register'
  let payload = data
  // #ifdef MP-WEIXIN
  url = '/api/wechat/register'
  payload = { ...data, nickname: data.username, wechatCode: await getWechatLoginCode(uni) }
  // #endif
  const requestOptions = { url, method: 'POST', data: payload, silent: true }
  // #ifdef H5
  requestOptions.header = { 'X-Client-Platform': 'h5' }
  // #endif
  // #ifdef APP-PLUS
  requestOptions.header = { 'X-Client-Platform': 'app' }
  // #endif
  return request(requestOptions)
}

function acceptCommittedPhoneResult(error, hasResult) {
  const result = error?.data
  // The backend retains the application result when only mirror confirmation is pending.
  if (error?.statusCode === 202 && result?.code === 'DB_MIRROR_CONFIRMATION_PENDING' && hasResult(result.data)) {
    return result
  }
  throw error
}

export function sendPhoneSms(phone, purpose, options = {}) {
  const data = purpose === 'register' ? { phone, purpose, username: options.username } : { phone, purpose }
  return request({ url: '/api/phone/sms/send', method: 'POST', data, needAuth: options.needAuth === true, silent: true })
    .catch(error => acceptCommittedPhoneResult(error, result =>
      typeof result?.challengeId === 'string' && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(result.challengeId)))
}

export function resetPasswordByPhone(data) {
  return request({ url: '/api/phone/password/reset', method: 'POST', data, silent: true })
}

export function bindPhone(data) {
  return request({ url: '/api/phone/bind', method: 'POST', data, needAuth: true, silent: true })
    .catch(error => acceptCommittedPhoneResult(error, result => result?.phoneVerified === true && result.phone === data.phone))
}

export async function login(data, options = {}) {
  // #ifdef MP-WEIXIN
  return createWechatPasswordLoginFlow({
    runtime: uni,
    previewMerge: data => request({ url: '/api/account-merge/preview', method: 'POST', data, silent: true }),
    commitMerge: data => request({ url: '/api/account-merge/commit', method: 'POST', data, silent: true }),
    chooseMerge: options.chooseMerge,
    login: payload => request({ url: '/api/wechat/password-login', method: 'POST', data: payload, silent: true })
  })(data, options.isActive)
  // #endif
  // #ifndef MP-WEIXIN
  return request({ url: '/api/login', method: 'POST', data })
  // #endif
}

// #ifdef MP-WEIXIN
export function wechatLogin(data) {
  return request({ url: '/api/wechat/login', method: 'POST', data, silent: true })
}

export function bindWechat(data, token) {
  // Keep the explicit binding endpoint available to existing callers.
  return request({
    url: '/api/wechat/bind', method: 'POST', data, silent: true,
    header: { Authorization: `Bearer ${token}` }
  })
}

// #endif

// Binding status is also used by the H5/App login reminder.
export function getPreviousLogin() {
  return request({ url: '/api/user/previous-login', needAuth: true, silent: true })
}

export function getLoginHistory() {
  return request({ url: '/api/user/login-history', needAuth: true, silent: true })
}

export function getRecentLogin() {
  return request({ url: '/api/user/recent-login', needAuth: true, silent: true })
}

export function getWechatLoginSettings() {
  return request({ url: '/api/wechat/login-settings', needAuth: true, silent: true })
}

// #ifdef MP-WEIXIN
export function updateWechatLoginSettings(allowOtherWechatLogin) {
  return request({
    url: '/api/wechat/login-settings', method: 'PUT', needAuth: true, silent: true,
    data: { allowOtherWechatLogin }
  })
}
// #endif

export function logout() {
  return request({
    url: '/api/logout',
    method: 'POST',
    needAuth: true
  })
}

export function changePassword({ username, password, new_password }) {
  return request({
    url: '/api/change_password',
    method: 'POST',
    data: {
      username,
      password,
      new_password
    },
    header: {
      'Authorization': `Bearer ${uni.getStorageSync('token')}`,
      'Content-Type': 'application/json'
    }
  })
} 

export function userinfo(avatar="true", options = {}) {
  const token = uni.getStorageSync('token')
  return request({
    url: '/api/userinfo?avater='+avatar,
    method: 'GET',
    ...options,
    header: {
      'Authorization': `Bearer ${token}`, // 服务器需要Bearer前缀
      'Content-Type': 'application/json'
    }
  })
}

/**
 * 更新用户个人资料
 * @param {Object} data - 用户资料数据
 * @param {string} data.username - 用户名
 * @param {string} data.avatar - 头像URL
 * @param {string} data.bio - 个人简介
 * @param {string} data.phone - 联系电话
 * @param {string} data.email - 邮箱
 * @param {string} data.location - 所在地区
 * @returns {Promise}
 */
export function updateUserProfile(data) {
  const token = uni.getStorageSync('token')
  const payload = {}
  for (const field of ['username', 'nickname', 'avatar', 'bio', 'phone', 'email', 'location', 'provinceCode', 'cityCode', 'districtCode', 'communityCode']) {
    if (data[field] !== undefined) payload[field] = data[field]
  }
  return request({
    url: '/api/profile',
    method: 'PUT',
    data: payload,
    header: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
    needAuth: true
  })
}

/**
 * 获取用户详细资料
 * @returns {Promise}
 */
export function getUserProfile() {
  const token = uni.getStorageSync('token')
  return request({
    url: '/api/profile',
    method: 'GET',
    header: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
    needAuth: true
  })
}
