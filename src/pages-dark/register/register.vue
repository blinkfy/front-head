<template> 
  <!-- #ifdef H5 || APP-PLUS -->
  <H5WechatRegistrationGuide
    v-if="!webRegistrationAllowed"
    :dark="true"
    :checking="webRegistrationLoading"
    :policy-error="webRegistrationError"
    @login="goLogin"
  />
  <!-- #endif -->
  <view class="register-bg" v-if="webRegistrationAllowed" :class="{ 'privacy-open': showPrivacyDetails }">
    <!-- 科技背景动效 -->
    <view class="tech-bg">
      <view class="tech-grid"></view>
      <view class="floating-particles">
        <view class="particle" v-for="n in 8" :key="n" :style="getParticleStyle(n)"></view>
      </view>
      <view class="circuit-lines">
        <view class="circuit-line line-1"></view>
        <view class="circuit-line line-2"></view>
        <view class="circuit-line line-3"></view>
      </view>
    </view>
    
    <!-- 主注册卡片 -->
    <view class="register-card">
      <!-- 头部区域 -->
      <view class="register-header">
        <view class="register-back" @click="goBack">
          <image class="register-back-icon" src="/static/icons/chevron_left_32.webp.png" mode="aspectFit" />
        </view>
        <view class="app-logo">
          <image src="/static/person.webp.png" class="logo-image" mode="aspectFit" />
          <view class="logo-rings">
            <view class="ring ring-1"></view>
            <view class="ring ring-2"></view>
            <view class="ring ring-3"></view>
          </view>
        </view>
        <view class="register-title">加入分投侠</view>
        <view class="register-subtitle">
          <text class="subtitle-line">创建您的专属账号</text>
          <text class="subtitle-line">开启智能分类之旅</text>
        </view>
      </view>
      
      <!-- 注册表单 -->
      <form class="register-form" @submit.prevent="onRegister">
        <view class="form-group">
          <view class="form-label"><ManifestIcon id="user_profile" size="32rpx" /><text>用户名</text></view>
          <view class="input-wrapper-simple">
            <input
              v-model="username"
                :focus="focusedField === 'username'"
                aria-label="用户名"
                :aria-invalid="!!fieldErrors.username"
              @blur="username = $event.detail.value"
              placeholder="请输入用户名"
              maxlength="20"
              class="form-input-simple"
              :type="usernameInputType"
              confirm-type="next"
              @confirm="focusField('password')"
            />
          </view>
          <text v-if="fieldErrors.username" class="field-error" role="alert">{{ fieldErrors.username }}</text>
        </view>
        
        <view class="form-group">
          <view class="form-label"><ManifestIcon id="password" size="32rpx" /><text>密码</text></view>
          <view class="input-wrapper-simple">
            <input
              v-model="password"
                :focus="focusedField === 'password'"
                aria-label="密码"
                :aria-invalid="!!fieldErrors.password"
              :key="passwordKey"
              :type="showPwd ? 'text' : 'password'"
              placeholder="请输入密码"
              maxlength="20"
              class="form-input-simple"
              confirm-type="next"
              @confirm="focusField('confirmPwd')"
            />
            <view class="pwd-toggle" role="button" tabindex="0" :aria-label="showPwd ? '隐藏密码' : '显示密码'" @keydown.enter.prevent="togglePassword" @keydown.space.prevent="togglePassword" @click="togglePassword">
              <image class="toggle-icon" :src="showPwd ? '/static/icons/visibility_off_32.webp.png' : '/static/icons/visibility_32.webp.png'" mode="aspectFit" />
            </view>
          </view>
          <text v-if="fieldErrors.password" class="field-error" role="alert">{{ fieldErrors.password }}</text>
        </view>
        
        <view class="form-group">
          <view class="form-label"><ManifestIcon id="password" size="32rpx" /><text>确认密码</text></view>
          <view class="input-wrapper-simple">
            <input
              v-model="confirmPwd"
                :focus="focusedField === 'confirmPwd'"
                aria-label="确认密码"
                :aria-invalid="!!fieldErrors.confirmPwd"
              :key="confirmPasswordKey"
              :type="showConfirmPwd ? 'text' : 'password'"
              placeholder="请再次输入密码"
              maxlength="20"
              class="form-input-simple"
              confirm-type="next"
              @confirm="focusField('phone')"
            />
            <view class="pwd-toggle" role="button" tabindex="0" :aria-label="showConfirmPwd ? '隐藏确认密码' : '显示确认密码'" @keydown.enter.prevent="toggleConfirmPassword" @keydown.space.prevent="toggleConfirmPassword" @click="toggleConfirmPassword">
              <image class="toggle-icon" :src="showConfirmPwd ? '/static/icons/visibility_off_32.webp.png' : '/static/icons/visibility_32.webp.png'" mode="aspectFit" />
            </view>
          </view>
          <text v-if="fieldErrors.confirmPwd" class="field-error" role="alert">{{ fieldErrors.confirmPwd }}</text>
        </view>

        <view class="form-group">
          <view class="form-label"><ManifestIcon id="device_connect" size="32rpx" /><text>手机号</text></view>
          <view class="input-wrapper-simple">
            <input v-model="phone" :focus="focusedField === 'phone'" :aria-invalid="!!fieldErrors.phone" aria-label="手机号" type="number" maxlength="11" placeholder="请输入手机号" class="form-input-simple" />
          </view>
          <text v-if="fieldErrors.phone" class="field-error" role="alert">{{ fieldErrors.phone }}</text>
        </view>

        <!-- 图形验证码 -->
        <view class="form-group">
          <view class="form-label"><ManifestIcon id="shield_captcha" size="32rpx" /><text>图形验证码</text></view>
          <captcha-box v-model="captchaInput" ref="captchaRef" @confirm="sendCode" />
          <text class="hint" v-if="captchaHint">{{ captchaHint }}</text>
        </view>

        <view class="form-group">
          <view class="form-label"><ManifestIcon id="shield_captcha" size="32rpx" /><text>短信验证码</text></view>
          <view class="sms-row">
            <view class="input-wrapper-simple sms-input-wrap">
              <input v-model="smsCode" :focus="focusedField === 'smsCode'" :aria-invalid="!!fieldErrors.smsCode" aria-label="短信验证码" type="number" maxlength="6" placeholder="请输入6位验证码" class="form-input-simple" @confirm="onRegister" />
            </view>
            <button class="sms-send" :disabled="isLoading || smsBusy || smsCountdown > 0" @click.prevent="sendCode">{{ smsBusy ? '发送中' : smsCountdown ? `${smsCountdown}s 后重发` : '获取验证码' }}</button>
          </view>
          <text v-if="fieldErrors.smsCode" class="field-error" role="alert">{{ fieldErrors.smsCode }}</text>
        </view>

        <!-- #ifdef APP-PLUS || MP-WEIXIN -->
        <registration-privacy-agreement v-model="privacyAccepted" dark @open="showPrivacyDetails = true" />
        <!-- #endif -->

        <button class="register-btn" type="button" :disabled="isLoading" @click="onRegister">
          <view class="btn-content" v-if="!isLoading">
            <ManifestIcon class="btn-icon" id="submit_action" :scale="1.2" />
            <text class="btn-text">创建账号</text>
          </view>
          <view class="loading-content" v-else>
            <view class="loading-spinner"></view>
            <text class="loading-text">正在注册...</text>
          </view>
          <view class="btn-glow"></view>
        </button>
        
        <view class="login-row">
          <text class="login-prefix">已有账号？</text>
          <text class="login-link" @click="goLogin">立即登录</text>
        </view>
      </form>
    </view>
    <!-- Keep the fixed agreement dialog outside the card's clipped visual layers. -->
    <!-- #ifdef APP-PLUS || MP-WEIXIN -->
    <registration-privacy-agreement
      v-if="showPrivacyDetails"
      modal-only
      :visible="showPrivacyDetails"
      dark
      @close="showPrivacyDetails = false"
    />
    <!-- #endif -->
  </view>
</template>

<script setup>
import { loginNavigationRuntime } from '@/utils/account/login-navigation-runtime.js'
// #ifdef MP-WEIXIN
import { onLoad } from '@dcloudio/uni-app'
import { captureRegistrationEntry, miniRegistrationRelay } from '@/utils/account/registration-relay.js'
// #endif
import { ref, onMounted } from 'vue'
import { useRegistrationForm } from '@/utils/account/use-registration-form.js'
// #ifdef H5 || APP-PLUS
import { onShow } from '@dcloudio/uni-app'
import H5WechatRegistrationGuide from '@/components/account/H5WechatRegistrationGuide.vue'
// #endif
import CaptchaBox from '@/components/account/CaptchaBox-black.vue'
import ManifestIcon from '@/components/ManifestIcon.vue'
import { returnToLogin } from '@/utils/account/login-navigation.mjs'
// #ifdef APP-PLUS || MP-WEIXIN
import RegistrationPrivacyAgreement from '@/components/account/RegistrationPrivacyAgreement.vue'
// #endif

const loginUrl = '/pages-dark/index/index'

// #ifdef MP-WEIXIN
onLoad(options => {
  captureRegistrationEntry(options)
  // Existing sessions still need a fresh WeChat login before authorizing the webpage.
  if (miniRegistrationRelay.getPending() && uni.getStorageSync('token')) {
    uni.redirectTo({ url: loginUrl + '?webRegistration=1' })
  }
})
// #endif

let usernameInputType = 'text'
// #ifdef MP-WEIXIN
usernameInputType = typeof uni.canIUse === 'function' && uni.canIUse('input.type.nickname') ? 'nickname' : 'text'
// #endif
const {
  username, password, confirmPwd, fieldErrors, focusedField, focusField, isLoading, privacyAccepted,
  phone, smsCode, smsBusy, smsCountdown, sendCode, captchaInput, captchaHint, captchaRef, webRegistrationAllowed, webRegistrationLoading,
  webRegistrationError, refreshH5RegistrationPolicy, onRegister
} = useRegistrationForm(loginUrl)
const showPwd = ref(false)
const showConfirmPwd = ref(false)
const passwordKey = ref(0) // 用于强制重新渲染密码输入框
const confirmPasswordKey = ref(0) // 用于强制重新渲染确认密码输入框
// #ifdef APP-PLUS || MP-WEIXIN
const showPrivacyDetails = ref(false)
// #endif

// 生成粒子动画样式
const getParticleStyle = (index) => {
  const positions = [
    { left: '5%', top: '15%', animationDelay: '0s' },
    { left: '20%', top: '80%', animationDelay: '2s' },
    { left: '80%', top: '25%', animationDelay: '1s' },
    { left: '90%', top: '70%', animationDelay: '3s' },
    { left: '15%', top: '45%', animationDelay: '1.5s' },
    { left: '75%', top: '10%', animationDelay: '2.5s' },
    { left: '40%', top: '85%', animationDelay: '0.5s' },
    { left: '60%', top: '55%', animationDelay: '3.5s' }
  ]
  return positions[index - 1] || positions[0]
}

function goBack() {
  // #ifdef MP-WEIXIN
  void miniRegistrationRelay.cancel()
  // #endif
  goLogin()
}

function goLogin() {
  returnToLogin({ runtime: loginNavigationRuntime, url: loginUrl })
}

// 切换密码显示/隐藏
function togglePassword() {
  showPwd.value = !showPwd.value
  // 微信小程序中强制重新渲染input组件
  /* #ifdef MP-WEIXIN */
  passwordKey.value++
  /* #endif */
}

// 切换确认密码显示/隐藏
function toggleConfirmPassword() {
  showConfirmPwd.value = !showConfirmPwd.value
  // 微信小程序中强制重新渲染input组件
  /* #ifdef MP-WEIXIN */
  confirmPasswordKey.value++
  /* #endif */
}


// 页面加载时先生成一次
// #ifdef H5 || APP-PLUS
onShow(() => {
  void refreshH5RegistrationPolicy()
})
// #endif
onMounted(() => {
  // #ifdef H5 || APP-PLUS
  void refreshH5RegistrationPolicy()
  // #endif
  // captcha component will initialize itself
})
</script>

<style scoped>
.field-error { display: block; margin-top: 10rpx; color: #ffb4ab; font-size: 24rpx; line-height: 1.5; }
/* 主背景 */
.register-bg {
  min-height: 100vh;
  background: linear-gradient(135deg, #0a0e27 0%, #1a1f3a 25%, #2d1b69 50%, #1e3a5f 100%);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 40rpx;
  position: relative;
  overflow: hidden;
}

.register-bg.privacy-open {
  overflow: visible;
}

/* 科技背景元素 */
.tech-bg {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  z-index: 1;
}

.tech-grid {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  background-image: 
    linear-gradient(rgba(64, 224, 255, 0.1) 1px, transparent 1px),
    linear-gradient(90deg, rgba(64, 224, 255, 0.1) 1px, transparent 1px);
  background-size: 50px 50px;
  animation: gridMove 20s linear infinite;
}

@keyframes gridMove {
  0% { transform: translate(0, 0); }
  100% { transform: translate(50px, 50px); }
}

/* 浮动粒子 */
.floating-particles {
  position: absolute;
  width: 100%;
  height: 100%;
}

.particle {
  position: absolute;
  width: 6rpx;
  height: 6rpx;
  background: linear-gradient(45deg, #40e0ff, #4ecdc4);
  border-radius: 50%;
  animation: float 8s ease-in-out infinite;
  box-shadow: 0 0 20rpx rgba(64, 224, 255, 0.6);
}

@keyframes float {
  0%, 100% { transform: translateY(0px) scale(1); opacity: 0.7; }
  50% { transform: translateY(-20px) scale(1.2); opacity: 1; }
}

/* 电路线条 */
.circuit-lines {
  position: absolute;
  width: 100%;
  height: 100%;
}

.circuit-line {
  position: absolute;
  background: linear-gradient(90deg, transparent, #40e0ff, transparent);
  opacity: 0.3;
  animation: pulse 4s ease-in-out infinite;
}

.line-1 {
  top: 20%;
  left: 0;
  width: 100%;
  height: 2rpx;
  animation-delay: 0s;
}

.line-2 {
  top: 60%;
  left: 0;
  width: 100%;
  height: 2rpx;
  animation-delay: 1.5s;
}

.line-3 {
  top: 0;
  left: 70%;
  width: 2rpx;
  height: 100%;
  background: linear-gradient(0deg, transparent, #4ecdc4, transparent);
  animation-delay: 3s;
}

@keyframes pulse {
  0%, 100% { opacity: 0.3; }
  50% { opacity: 0.8; }
}

/* 主注册卡片 */
.register-card {
  width: 90vw;
  max-width: 100vh;
  background: rgba(15, 15, 35, 0.95);
  border-radius: 32rpx;
  backdrop-filter: blur(20px);
  border: 2rpx solid rgba(64, 224, 255, 0.3);
  box-shadow: 
    0 16rpx 64rpx rgba(0, 0, 0, 0.4),
    0 0 80rpx rgba(64, 224, 255, 0.1),
    inset 0 2rpx 0 rgba(255, 255, 255, 0.1);
  padding: 38rpx 45rpx;
  position: relative;
  z-index: 2;
  overflow: hidden;
}

.register-card::before {
  content: '';
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 2rpx;
  background: linear-gradient(90deg, transparent, #40e0ff, transparent);
  animation: scanTop 3s ease-in-out infinite;
}

@keyframes scanTop {
  0%, 100% { opacity: 0; }
  50% { opacity: 1; }
}

/* 头部区域 */
.register-header {
  text-align: center;
  margin-bottom: 38rpx;
  position: relative;
}

.register-back {
  position: absolute;
  z-index: 5;
  top: 16rpx;
  left: 0;
  width: 72rpx;
  height: 72rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 1rpx solid rgba(64, 224, 255, 0.24);
  border-radius: 50%;
  background: rgba(64, 224, 255, 0.08);
}

.register-back-icon { width: 44rpx; height: 44rpx; }

.app-logo {
  position: relative;
  display: inline-block;
  margin-bottom: 22rpx;
}

.logo-image {
  width: 112rpx;
  height: 112rpx;
  display: block;
  border-radius: 50%;
  filter: drop-shadow(0 0 30rpx rgba(64, 224, 255, 0.6));
  z-index: 2;
  position: relative;
  background: linear-gradient(135deg, rgba(255,255,255,0.1), rgba(64, 224, 255, 0.1));
  border: 3rpx solid rgba(64, 224, 255, 0.3);
  padding: 8rpx;
  animation: logoFloat 3s ease-in-out infinite;
}

@keyframes logoFloat {
  0%, 100% { 
    transform: translateY(0px) scale(1);
    filter: drop-shadow(0 0 30rpx rgba(64, 224, 255, 0.6));
  }
  50% { 
    transform: translateY(-6rpx) scale(1.05);
    filter: drop-shadow(0 8rpx 30rpx rgba(64, 224, 255, 0.8));
  }
}

.logo-rings {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
}

.ring {
  position: absolute;
  border: 2rpx solid rgba(64, 224, 255, 0.3);
  border-radius: 50%;
  animation: rotate 10s linear infinite;
}

.ring-1 {
  width: 140rpx;
  height: 140rpx;
  top: -70rpx;
  left: -70rpx;
  animation-duration: 8s;
}

.ring-2 {
  width: 180rpx;
  height: 180rpx;
  top: -90rpx;
  left: -90rpx;
  animation-duration: 12s;
  animation-direction: reverse;
}

.ring-3 {
  width: 220rpx;
  height: 220rpx;
  top: -110rpx;
  left: -110rpx;
  animation-duration: 15s;
}

@keyframes rotate {
  0% { transform: rotate(0deg); }
  100% { transform: rotate(360deg); }
}

.register-title {
  font-size: 44rpx;
  font-weight: 700;
  background: linear-gradient(45deg, #40e0ff, #4ecdc4, #44a08d);
  background-clip: text;
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  text-shadow: 0 0 30rpx rgba(64, 224, 255, 0.5);
  margin-bottom: 20rpx;
  letter-spacing: 3rpx;
}

.register-subtitle {
  display: flex;
  flex-direction: column;
  gap: 6rpx;
}

.subtitle-line {
  color: rgba(255, 255, 255, 0.7);
  font-size: 24rpx;
  letter-spacing: 2rpx;
}

/* 表单样式 */
.register-form {
  display: flex;
  flex-direction: column;
  gap: 10rpx;
}
.sms-row { display: flex; align-items: center; gap: 12rpx; margin-bottom: 24rpx; }
.sms-row .sms-input-wrap { flex: 1; min-width: 0; margin-bottom: 0; }
.sms-send { flex: 0 0 176rpx; height: 84rpx; margin: 0; padding: 0; line-height: 84rpx; border-radius: 16rpx; background: #33466f; color: #dbeafe; font-size: 23rpx; white-space: nowrap; }
.sms-send::after { border:0; }

.form-group {
  position: relative;
}

.form-label {
  display: flex;
  align-items: center;
  gap: 8rpx;
  font-size: 26rpx;
  color: #40e0ff;
  margin-bottom: 18rpx;
  font-weight: 600;
  letter-spacing: 1rpx;
}

/* 简化的输入框样式 - H5兼容 */
.input-wrapper-simple {
  position: relative;
  background: rgba(255, 255, 255, 0.1);
  border: 2rpx solid rgba(64, 224, 255, 0.5);
  border-radius: 16rpx;
  margin-bottom: 32rpx;
  min-height: 80rpx;
  transition: all 0.3s ease;
}

.input-wrapper-simple:focus-within {
  border-color: #40e0ff;
  box-shadow: 0 0 15rpx rgba(64, 224, 255, 0.3);
}

.form-input-simple {
  width: 100%;
  height: 80rpx;
  padding: 0 15rpx;
  background: transparent;
  border: none;
  outline: none;
  color: #fff;
  font-size: 28rpx;
  box-sizing: border-box;
  vertical-align: middle;
  
  /* H5端样式 - 使用flex居中 */
  /* #ifdef H5 */
  display: flex;
  align-items: center;
  line-height: normal;
  /* #endif */
  
  /* 微信小程序样式 - 使用line-height居中 */
  /* #ifdef MP-WEIXIN */
  line-height: 80rpx;
  padding-top: 0;
  padding-bottom: 0;
  /* #endif */
  
  /* App端样式 */
  /* #ifdef APP-PLUS */
  line-height: 80rpx;
  /* #endif */
  
  /* 支付宝小程序样式 */
  /* #ifdef MP-ALIPAY */
  line-height: 80rpx;
  /* #endif */
  
  /* 其他小程序样式 */
  /* #ifdef MP */
  line-height: 80rpx;
  /* #endif */
}

.form-input-simple::placeholder {
  color: rgba(255, 255, 255, 0.5);
  font-size: 26rpx;
  vertical-align: middle;
}

/* 微信小程序额外修复 */
/* #ifdef MP-WEIXIN */
.input-wrapper-simple {
  align-items: stretch;
}

.form-input-simple {
  display: flex;
  align-items: center;
  padding: 0 15rpx;
  line-height: normal;
}
/* #endif */

/* H5端额外优化 */
/* #ifdef H5 */
.form-input-simple:focus {
  outline: none;
}
/* #endif */

.pwd-toggle {
  position: absolute;
  right: 20rpx;
  top: 50%;
  transform: translateY(-50%);
  font-size: 30rpx;
  cursor: pointer;
  color: rgba(255, 255, 255, 0.6);
  transition: color 0.3s ease;
  z-index: 3;
  padding: 10rpx;
}

.toggle-icon { width: 40rpx; height: 40rpx; opacity: 0.9; }

.pwd-toggle:active {
  color: #40e0ff;
}

/* 科技风验证码区域 */
.captcha-container {
  display: flex;
  align-items: center;
  gap: 16rpx;
}

.captcha-input-wrapper {
  flex: 1;
  position: relative;
  background: rgba(255, 255, 255, 0.05);
  border-radius: 14rpx;
  border: 2rpx solid rgba(64, 224, 255, 0.3);
  backdrop-filter: blur(10px);
  transition: all 0.3s ease;
  overflow: hidden;
}

.captcha-input-wrapper.focused {
  border-color: #40e0ff;
  box-shadow: 
    0 0 20rpx rgba(64, 224, 255, 0.3),
    inset 0 0 20rpx rgba(64, 224, 255, 0.1);
}

.captcha-input {
  width: 100%;
  height: 75rpx;
  padding: 0 18rpx;
  background: transparent;
  border: none;
  outline: none;
  color: #fff !important;
  font-size: 26rpx;
  letter-spacing: 2rpx;
  -webkit-text-fill-color: #fff !important;
  text-transform: uppercase;
  vertical-align: middle;
  box-sizing: border-box;
  
  /* H5端样式 - 使用flex居中 */
  /* #ifdef H5 */
  display: flex;
  align-items: center;
  line-height: normal;
  /* #endif */
  
  /* 微信小程序样式 - 使用line-height居中 */
  /* #ifdef MP-WEIXIN */
  line-height: 75rpx;
  padding-top: 0;
  padding-bottom: 0;
  /* #endif */
  
  /* App端样式 */
  /* #ifdef APP-PLUS */
  line-height: 75rpx;
  /* #endif */
  
  /* 支付宝小程序样式 */
  /* #ifdef MP-ALIPAY */
  line-height: 75rpx;
  /* #endif */
  
  /* 其他小程序样式 */
  /* #ifdef MP */
  line-height: 75rpx;
  /* #endif */
}

.captcha-input::placeholder {
  color: rgba(255, 255, 255, 0.4) !important;
  vertical-align: middle;
}

/* 微信小程序验证码输入框额外修复 */
/* #ifdef MP-WEIXIN */
.captcha-input-wrapper {
  align-items: stretch;
}

.captcha-input {
  display: flex;
  align-items: center;
  padding: 0 18rpx;
  line-height: normal;
}
/* #endif */

.captcha-image-container {
  position: relative;
  width: 200rpx;
  height: 75rpx;
  border-radius: 12rpx;
  border: 2rpx solid rgba(64, 224, 255, 0.3);
  background: rgba(255, 255, 255, 0.05);
  backdrop-filter: blur(10px);
  cursor: pointer;
  overflow: hidden;
  transition: all 0.3s ease;
}

.captcha-image-container:hover {
  border-color: #40e0ff;
  box-shadow: 0 0 16rpx rgba(64, 224, 255, 0.4);
}

.captcha-image {
  width: 100%;
  height: 100%;
  border-radius: 10rpx;
}

.hint {
  color: #ff6b6b;
  font-size: 22rpx;
  margin-top: 8rpx;
  text-shadow: 0 0 8rpx rgba(255, 107, 107, 0.5);
}

/* 注册按钮 */
.register-btn {
  position: relative;
  width: 100%;
  padding: 28rpx 0;
  background: linear-gradient(45deg, #40e0ff, #4ecdc4, #44a08d);
  border: none;
  border-radius: 18rpx;
  color: #fff;
  font-size: 30rpx;
  font-weight: 600;
  cursor: pointer;
  overflow: hidden;
  transition: all 0.3s ease;
  box-shadow: 
    0 8rpx 32rpx rgba(64, 224, 255, 0.3),
    inset 0 2rpx 0 rgba(255, 255, 255, 0.2);
  margin-top: 12rpx;
}

.register-btn:disabled {
  opacity: 0.8;
  cursor: not-allowed;
}

.register-btn:active:not(:disabled) {
  transform: translateY(2rpx);
  box-shadow: 
    0 4rpx 16rpx rgba(64, 224, 255, 0.4),
    inset 0 2rpx 0 rgba(255, 255, 255, 0.2);
}

.btn-content,
.loading-content {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12rpx;
  position: relative;
  z-index: 2;
}

.btn-icon {
  font-size: 26rpx;
}

.btn-text {
  letter-spacing: 2rpx;
}

.loading-spinner {
  width: 26rpx;
  height: 26rpx;
  border: 3rpx solid rgba(255, 255, 255, 0.3);
  border-top: 3rpx solid #fff;
  border-radius: 50%;
  animation: spin 1s linear infinite;
}

@keyframes spin {
  0% { transform: rotate(0deg); }
  100% { transform: rotate(360deg); }
}

.loading-text {
  letter-spacing: 2rpx;
}

.btn-glow {
  position: absolute;
  top: 0;
  left: -100%;
  width: 100%;
  height: 100%;
  background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.4), transparent);
  transition: left 0.6s ease;
}

.register-btn:active:not(:disabled) .btn-glow {
  left: 100%;
}

/* 登录区域 */
.login-row {
  text-align: center;
  margin-top: 16rpx;
}

.login-prefix {
  color: rgba(255, 255, 255, 0.6);
  font-size: 24rpx;
  margin-right: 8rpx;
}

.login-link {
  color: #40e0ff;
  font-weight: 600;
  font-size: 24rpx;
  cursor: pointer;
  text-decoration: none;
  transition: all 0.3s ease;
  text-shadow: 0 0 10rpx rgba(64, 224, 255, 0.5);
}

.login-link:active {
  color: #4ecdc4;
  text-shadow: 0 0 15rpx rgba(78, 205, 196, 0.8);
}
</style>
