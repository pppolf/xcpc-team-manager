<template>
  <div class="login-container">
    <div class="login-box">
      <div class="login-header">
        <el-icon :size="40" color="#409EFF" class="logo-icon"><Trophy /></el-icon>
        <h2>XCPC 集训队管理系统</h2>
      </div>
      <el-card class="login-card" shadow="hover">
        <h3 class="association-title">协会官网账号登录</h3>
        <p class="association-tip">使用协会官网账号或邮箱，按已绑定学号关联队员。</p>
        <el-tabs v-model="loginType" stretch @tab-change="errorMsg = ''">
          <el-tab-pane label="账号密码" name="password" />
          <el-tab-pane label="邮箱验证码" name="code" />
        </el-tabs>
        <el-form label-position="top" size="large" @submit.prevent="handleLogin">
          <el-form-item :label="loginType === 'code' ? '官网绑定邮箱' : '官网账号或邮箱'">
            <el-input
              v-model="account"
              :placeholder="
                loginType === 'code'
                  ? '请输入官网绑定邮箱'
                  : '请输入官网账号或邮箱（不支持学号登录）'
              "
              :prefix-icon="User"
              autocomplete="username"
            />
          </el-form-item>
          <el-form-item v-if="loginType === 'password'" label="官网密码">
            <el-input
              v-model="password"
              type="password"
              placeholder="请输入协会官网密码"
              :prefix-icon="Lock"
              show-password
              autocomplete="current-password"
            />
          </el-form-item>
          <el-form-item v-else label="邮箱验证码">
            <div class="code-row">
              <el-input
                v-model="code"
                placeholder="六位验证码"
                maxlength="6"
                inputmode="numeric"
                autocomplete="one-time-code"
              />
              <el-button :disabled="countdown > 0" :loading="sendingCode" @click="sendCode">
                {{ countdown > 0 ? `${countdown} 秒后重发` : '发送验证码' }}
              </el-button>
            </div>
          </el-form-item>
          <el-button
            type="primary"
            native-type="submit"
            class="w-100 login-btn"
            :loading="loading"
            round
            >登录</el-button
          >
          <div v-if="errorMsg" class="error-text" role="alert">
            <el-icon><WarningFilled /></el-icon>{{ errorMsg }}
          </div>
        </el-form>
        <a
          class="association-link"
          href="https://www.cwnupaa.com"
          target="_blank"
          rel="noopener noreferrer"
          >前往协会官网注册 / 找回密码</a
        >
      </el-card>
      <div class="login-footer">
        © 2025 — {{ new Date().getFullYear() }} XCPC 集训队管理系统 | 版权所有.
      </div>
    </div>
    <el-button class="system-login-entry" plain :icon="Lock" @click="systemVisible = true"
      >系统账号登录</el-button
    >
    <el-dialog
      v-model="systemVisible"
      title="系统账号登录"
      width="min(400px, calc(100vw - 32px))"
      @closed="clearSystemForm"
    >
      <p class="association-tip">仅供系统管理员 admin 使用。</p>
      <el-form label-position="top" @submit.prevent="handleSystemLogin">
        <el-form-item label="系统账号"
          ><el-input v-model="systemUsername" autocomplete="username"
        /></el-form-item>
        <el-form-item label="系统密码"
          ><el-input
            v-model="systemPassword"
            type="password"
            show-password
            autocomplete="current-password"
        /></el-form-item>
        <p v-if="systemError" class="error-text" role="alert">{{ systemError }}</p>
        <el-button native-type="submit" type="primary" class="w-100" :loading="systemLoading"
          >登录系统账号</el-button
        >
      </el-form>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, onUnmounted } from 'vue'
import { loginApi, systemLoginApi, sendLoginCodeApi, type LoginResponse } from '@/api'
import { useUserStore } from '@/stores/user'
import { ElMessage } from 'element-plus'
import { User, Lock, Trophy, WarningFilled } from '@element-plus/icons-vue'

const loginType = ref<'password' | 'code'>('password')
const account = ref('')
const password = ref('')
const code = ref('')
const loading = ref(false)
const errorMsg = ref('')
const sendingCode = ref(false)
const countdown = ref(0)
let countdownTimer: ReturnType<typeof setInterval> | undefined
const systemVisible = ref(false)
const systemUsername = ref('admin')
const systemPassword = ref('')
const systemLoading = ref(false)
const systemError = ref('')
const userStore = useUserStore()
const errorText = (error: unknown) =>
  error instanceof Error ? error.message : '登录失败，请稍后重试'

const finishLogin = async (data: LoginResponse) => {
  userStore.setToken(data.token)
  userStore.setUser(data.user)
  ElMessage.success(`欢迎回来，${data.user.realName}`)
  window.location.replace('/admin/overview')
}
const handleLogin = async () => {
  if (loading.value) return
  errorMsg.value = ''
  const credential = loginType.value === 'code' ? code.value.trim() : password.value
  if (!account.value.trim() || !credential) {
    errorMsg.value = '请填写账号和登录凭证'
    return
  }
  loading.value = true
  try {
    await finishLogin(await loginApi(loginType.value, account.value.trim(), credential))
  } catch (error) {
    errorMsg.value = errorText(error)
  } finally {
    password.value = ''
    code.value = ''
    loading.value = false
  }
}
const sendCode = async () => {
  if (sendingCode.value || countdown.value > 0) return
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(account.value.trim())) {
    errorMsg.value = '请输入正确的官网绑定邮箱'
    return
  }
  sendingCode.value = true
  errorMsg.value = ''
  try {
    await sendLoginCodeApi(account.value.trim())
    ElMessage.success('验证码已发送，请查看邮箱')
    countdown.value = 60
    countdownTimer = setInterval(() => {
      countdown.value -= 1
      if (countdown.value <= 0) clearInterval(countdownTimer)
    }, 1000)
  } catch (error) {
    errorMsg.value = errorText(error)
  } finally {
    sendingCode.value = false
  }
}
const clearSystemForm = () => {
  systemPassword.value = ''
  systemError.value = ''
}
const handleSystemLogin = async () => {
  if (systemLoading.value) return
  if (!systemUsername.value.trim() || !systemPassword.value) {
    systemError.value = '请填写系统账号和密码'
    return
  }
  systemError.value = ''
  systemLoading.value = true
  try {
    await finishLogin(await systemLoginApi(systemUsername.value.trim(), systemPassword.value))
  } catch (error) {
    systemError.value = errorText(error)
  } finally {
    systemPassword.value = ''
    systemLoading.value = false
  }
}
onUnmounted(() => clearInterval(countdownTimer))
</script>

<style scoped>
.login-container {
  display: flex;
  justify-content: center;
  align-items: center;
  min-height: 100vh;
  box-sizing: border-box;
  padding: 24px 24px 90px;
  /* 使用深色渐变背景，显得更专业 */
  background: linear-gradient(135deg, #1c2438 0%, #3a527f 100%);
  background-size: cover;
}

.login-box {
  text-align: center;
  z-index: 1;
  width: min(420px, 100%);
}

.login-header {
  margin-bottom: 30px;
  color: #fff;
  display: flex;
  align-items: center;
  justify-content: center;
  text-shadow: 0 2px 4px rgba(0, 0, 0, 0.3);
}
.logo-icon {
  margin-right: 10px;
}
.login-header h2 {
  margin: 0;
  font-size: 28px;
  font-weight: 600;
}

.login-card {
  width: 100%;
  border-radius: 12px;
  /* 让卡片稍微透明一点，透出背景 */
  background: rgba(255, 255, 255, 0.95);
  backdrop-filter: blur(10px);
  border: none;
  box-shadow: 0 8px 30px rgba(0, 0, 0, 0.3) !important;
  padding: 20px 10px;
}

.login-btn {
  font-weight: bold;
  font-size: 16px;
  height: 45px;
  margin-top: 10px;
  box-shadow: 0 4px 12px rgba(64, 158, 255, 0.4);
  transition: all 0.3s;
}
.login-btn:hover {
  transform: translateY(-2px);
  box-shadow: 0 6px 16px rgba(64, 158, 255, 0.5);
}

.w-100 {
  width: 100%;
}
.tips-divider {
  margin-top: 30px;
  margin-bottom: 20px;
}
.tips-divider :deep(.el-divider__text) {
  background-color: transparent;
  color: #909399;
  font-size: 13px;
}

.quick-login {
  display: flex;
  justify-content: center;
  gap: 10px;
  flex-wrap: wrap;
}
.tag-btn {
  cursor: pointer;
  transition: all 0.3s;
  font-weight: 500;
}
.tag-btn:hover {
  transform: scale(1.05);
}

.error-text {
  color: #f56c6c;
  margin-top: 15px;
  font-size: 13px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
}
.login-footer {
  margin-top: 30px;
  color: rgba(255, 255, 255, 0.6);
  font-size: 12px;
}

@media screen and (max-width: 480px) {
  .login-container {
    align-items: flex-start;
    padding: 42px 14px 90px;
  }

  .login-header {
    flex-direction: column;
    gap: 10px;
    margin-bottom: 20px;
  }

  .logo-icon {
    margin-right: 0;
  }

  .login-header h2 {
    font-size: 22px;
    line-height: 1.35;
  }

  .login-card {
    padding: 12px 4px;
    border-radius: 16px;
  }

  .login-footer {
    margin-top: 18px;
    padding: 0 8px;
    line-height: 1.5;
  }
}
.association-title {
  margin: 0 0 8px;
  color: #303133;
}
.association-tip {
  color: #909399;
  font-size: 13px;
  line-height: 1.6;
}
.association-link {
  display: inline-block;
  margin-top: 24px;
  color: #409eff;
  font-size: 13px;
}
.code-row {
  display: flex;
  gap: 10px;
  width: 100%;
}
.code-row .el-input {
  min-width: 0;
}
.system-login-entry {
  position: fixed;
  right: 24px;
  bottom: 24px;
  z-index: 2;
}
</style>
