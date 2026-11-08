<template>
  <div class="member-list-container">
    <el-card shadow="hover" class="filter-card">
      <div class="filter-header">
        <div class="title-area">
          <h3>队员花名册</h3>
          <span class="subtitle">管理所有队员信息、状态及竞赛数据</span>
        </div>
        <div class="action-area" v-if="userStore.isAdmin">
          <el-button
            type="success"
            plain
            :icon="Download"
            :loading="exporting"
            @click="handleExportActiveMembers"
          >
            导出现役队员
          </el-button>
          <el-button type="warning" plain :icon="Refresh" @click="handleOpenBatchRefresh">
            批量刷新数据
          </el-button>
          <el-button type="primary" :icon="Plus" @click="openDialog('add')"> 新增队员 </el-button>
        </div>
      </div>

      <el-form
        :model="filterForm"
        label-position="top"
        class="filter-form"
        @submit.prevent="handleSearch"
      >
        <div class="filter-grid">
          <el-form-item label="学号 / 系统账号">
            <el-input
              v-model="filterForm.username"
              placeholder="输入学号或系统账号"
              clearable
              :prefix-icon="Search"
              maxlength="100"
            />
          </el-form-item>
          <el-form-item label="姓名">
            <el-input
              v-model="filterForm.realName"
              placeholder="输入队员姓名"
              clearable
              :prefix-icon="Search"
              maxlength="100"
            />
          </el-form-item>
          <el-form-item label="学院">
            <el-input
              v-model="filterForm.college"
              placeholder="输入学院名称"
              clearable
              maxlength="100"
            />
          </el-form-item>
          <el-form-item label="年级">
            <el-input
              v-model="filterForm.grade"
              placeholder="例如：2023级"
              clearable
              maxlength="100"
            />
          </el-form-item>
          <el-form-item label="性别">
            <el-select v-model="filterForm.gender" placeholder="全部性别" clearable>
              <el-option label="男" value="男" />
              <el-option label="女" value="女" />
            </el-select>
          </el-form-item>
          <el-form-item label="状态">
            <el-select v-model="filterForm.status" placeholder="全部状态" clearable>
              <el-option label="现役" value="Active" />
              <el-option label="已退役" value="Retired" />
            </el-select>
          </el-form-item>
          <el-form-item label="角色">
            <el-select v-model="filterForm.role" placeholder="全部角色" clearable>
              <el-option v-for="r in roleOptions" :key="r" :label="formatRole(r)" :value="r" />
            </el-select>
          </el-form-item>
          <el-form-item label="队伍">
            <el-select v-model="filterForm.trainingTeam" placeholder="全部队伍" clearable>
              <el-option
                v-for="team in trainingTeamOptions"
                :key="team.value"
                :label="team.label"
                :value="team.value"
              />
            </el-select>
          </el-form-item>
        </div>
        <div class="filter-footer">
          <div class="filter-summary" role="status" aria-live="polite">
            <span class="live-filter-hint"><span class="live-filter-dot" />实时筛选</span>
            <span v-if="loading">正在更新结果…</span>
            <span v-else-if="loadFailed">暂时无法加载，筛选内容已保留</span>
            <span v-else-if="hasActiveFilters && pagination.total === 0"
              >未找到匹配队员，筛选内容已保留</span
            >
            <span v-else
              >共 <strong>{{ pagination.total }}</strong> 名队员</span
            >
          </div>
          <el-button :icon="RefreshRight" :disabled="!hasActiveFilters" @click="handleReset"
            >重置筛选</el-button
          >
        </div>
      </el-form>
    </el-card>

    <el-card shadow="never" class="table-card">
      <div v-if="userStore.isAdmin" class="batch-toolbar">
        <el-button :icon="Edit" @click="studentBatchVisible = true">按学号批量修改</el-button>
        <div class="batch-summary">本页已选择 {{ selectedMembers.length }} 名队员</div>
        <el-select
          v-model="batchStatus"
          clearable
          placeholder="在役状态保持不变"
          class="batch-team-select"
          :disabled="!selectedMembers.length || batchUpdating || loading"
        >
          <el-option label="设为现役" value="Active" /><el-option
            label="设为退役"
            value="Retired"
          />
        </el-select>
        <el-select
          v-model="batchTrainingTeam"
          clearable
          placeholder="队伍保持不变"
          class="batch-team-select"
          :disabled="!selectedMembers.length || batchUpdating || loading"
        >
          <el-option
            v-for="team in trainingTeamOptions"
            :key="team.value"
            :label="`设为${team.label}`"
            :value="team.value"
          />
        </el-select>
        <el-button
          type="primary"
          :disabled="!selectedMembers.length || (!batchStatus && !batchTrainingTeam) || loading"
          :loading="batchUpdating"
          @click="handleBatchUpdateMembers"
          >批量修改</el-button
        >
        <el-button
          v-if="selectedMembers.length"
          link
          :disabled="batchUpdating"
          @click="memberTable?.clearSelection()"
          >取消选择</el-button
        >
      </div>

      <el-table
        ref="memberTable"
        class="member-table"
        row-key="_id"
        :data="tableData"
        stripe
        style="width: 100%"
        v-loading="loading"
        size="large"
        scrollbar-always-on
        :scrollbar-tabindex="0"
        @selection-change="handleSelectionChange"
      >
        <template #empty>
          <el-empty
            v-if="!loading"
            :image-size="88"
            :description="
              hasActiveFilters ? '没有找到符合条件的队员，可调整筛选条件' : '暂无队员信息'
            "
          />
          <span v-else>正在加载队员信息…</span>
        </template>
        <el-table-column
          v-if="userStore.isAdmin"
          type="selection"
          :selectable="canSelectMember"
          :width="isCompactTable ? 36 : 48"
          fixed="left"
        />
        <el-table-column
          prop="realName"
          label="姓名"
          :width="isCompactTable ? 80 : 110"
          fixed="left"
          show-overflow-tooltip
        >
          <template #default="{ row }">
            <span class="name-text">{{ row.realName }}</span>
          </template>
        </el-table-column>
        <el-table-column prop="avatar" width="80" label="头像">
          <template #default="{ row }">
            <el-avatar :src="row.avatar" v-if="row.avatar" />
            <el-avatar v-else> {{ row.realName[0] }} </el-avatar>
          </template>
        </el-table-column>

        <el-table-column label="基本信息" min-width="280" show-overflow-tooltip>
          <template #default="{ row }">
            <div class="info-cell">
              <div class="info-row">
                <el-tag size="small" effect="plain">{{ row.studentId }}</el-tag>
                <span class="gender-tag" :class="row.gender === '男' ? 'male' : 'female'">
                  {{ row.gender }}
                </span>
              </div>
              <div class="info-row sub-text">{{ row.college }} · {{ row.professional }}</div>
            </div>
          </template>
        </el-table-column>

        <el-table-column prop="grade" label="年级" min-width="120" sortable />

        <el-table-column prop="trainingTeam" label="队伍" min-width="100" align="center">
          <template #default="{ row }">
            <el-tag :type="getTrainingTeamType(row.trainingTeam)" effect="plain">
              {{ formatTrainingTeam(row.trainingTeam) }}
            </el-tag>
          </template>
        </el-table-column>

        <el-table-column prop="status" label="状态" min-width="110">
          <template #default="{ row }">
            <el-tag v-if="row.status === 'Active'" type="success" effect="dark">现役</el-tag>
            <el-tag v-else-if="row.status === 'Retired'" type="primary" effect="dark"
              >⭐已退役</el-tag
            >
            <el-tag v-else type="warning">未知</el-tag>
          </template>
        </el-table-column>

        <el-table-column prop="role" label="角色" min-width="120">
          <template #default="{ row }">
            <el-tag :type="getRoleType(row.role)" effect="light">{{ formatRole(row.role) }}</el-tag>
          </template>
        </el-table-column>

        <el-table-column prop="lastMonthSolved" align="center" label="上次结算" min-width="110">
          <template #default="{ row }">
            <span class="last-solve">{{ row.lastMonthSolved || 0 }}</span>
          </template>
        </el-table-column>

        <el-table-column
          prop="problemNumber"
          align="center"
          label="总刷题数"
          min-width="150"
          sortable
        >
          <template #default="{ row }">
            <span class="problem-num">{{ row.problemNumber }}</span>
            <span
              v-if="row.problemNumber - (row.lastMonthSolved || 0) > 0"
              style="font-size: 12px; color: #67c23a; margin-left: 4px"
            >
              (+{{ row.problemNumber - (row.lastMonthSolved || 0) }})
            </span>
          </template>
        </el-table-column>

        <el-table-column
          label="操作"
          :width="isCompactTable ? 108 : userStore.isAdmin ? 210 : 160"
          fixed="right"
          align="center"
        >
          <template #default="{ row }">
            <div class="row-actions">
              <el-button link type="info" :icon="View" @click="handleView(row)"> 详情 </el-button>
              <el-button
                v-if="userStore.isAdmin"
                link
                type="primary"
                :icon="Edit"
                @click="openDialog('edit', row)"
                >编辑</el-button
              >
              <el-dropdown trigger="click">
                <el-button type="primary" link>更多</el-button>
                <template #dropdown>
                  <el-dropdown-menu>
                    <el-dropdown-item @click="openHistoryDialog(row)">荣誉档案</el-dropdown-item>
                    <template v-if="userStore.isAdmin">
                      <el-dropdown-item @click="updateProblemSolved(row)"
                        >刷新题量</el-dropdown-item
                      >
                      <el-dropdown-item
                        v-if="row.username === 'admin'"
                        @click="handleResetPassword(row)"
                        >重置密码</el-dropdown-item
                      >
                      <el-dropdown-item divided @click="handleDelete(row)"
                        >删除队员</el-dropdown-item
                      >
                    </template>
                  </el-dropdown-menu>
                </template>
              </el-dropdown>
            </div>
          </template>
        </el-table-column>
      </el-table>

      <div class="pagination-wrapper">
        <el-pagination
          v-model:current-page="pagination.page"
          v-model:page-size="pagination.pageSize"
          :page-sizes="[10, 20, 50, 100]"
          :total="pagination.total"
          :background="true"
          layout="total, sizes, prev, pager, next, jumper"
          @size-change="handleSizeChange"
          @current-change="handlePageChange"
        />
      </div>
    </el-card>

    <BatchRefreshDrawer ref="batchDrawerRef" />
    <el-dialog v-model="studentBatchVisible" title="按学号批量修改队员" width="min(620px, 94vw)">
      <el-alert
        type="info"
        :closable="false"
        title="一行一个学号。可只改在役状态、只改队伍，或同时修改；未选择的项目保持不变。"
      />
      <el-input
        v-model="batchStudentText"
        type="textarea"
        :rows="9"
        :disabled="studentBatchUpdating"
        class="batch-student-input"
        placeholder="例如：&#10;20240001&#10;20240002&#10;20240003"
      />
      <p class="batch-input-summary">
        已输入 {{ parsedStudentIds.length }} 个不同学号，重复行自动去重，学号前导零保留。
      </p>
      <el-form label-position="top" class="batch-fields">
        <el-form-item label="在役状态"
          ><el-select
            v-model="studentBatchStatus"
            clearable
            placeholder="保持原状态"
            :disabled="studentBatchUpdating"
            ><el-option label="设为现役" value="Active" /><el-option
              label="设为退役"
              value="Retired" /></el-select
        ></el-form-item>
        <el-form-item label="所属队伍"
          ><el-select
            v-model="studentBatchTeam"
            clearable
            placeholder="保持原队伍"
            :disabled="studentBatchUpdating"
            ><el-option label="设为一队" value="First" /><el-option
              label="设为二队"
              value="Second" /></el-select
        ></el-form-item>
      </el-form>
      <el-alert
        v-if="studentBatchResult"
        :type="
          hasBatchSkipped(studentBatchResult) || !studentBatchResult.matchedCount
            ? 'warning'
            : 'success'
        "
        :closable="false"
        :title="`已匹配 ${studentBatchResult.matchedCount} 名队员，实际修改 ${studentBatchResult.modifiedCount} 名`"
      >
        <p v-if="studentBatchResult.unchangedCount">
          {{ studentBatchResult.unchangedCount }} 名队员原本已是目标状态，无需重复修改。
        </p>
        <p v-if="studentBatchResult.notFound.length" class="batch-result-ids">
          未找到的学号：{{ studentBatchResult.notFound.join('、') }}
        </p>
        <p v-if="studentBatchResult.protected.length" class="batch-result-ids">
          系统或教师账号未修改：{{ studentBatchResult.protected.join('、') }}
        </p>
        <p v-if="studentBatchResult.changedDuringUpdateCount">
          {{ studentBatchResult.changedDuringUpdateCount }} 名队员资料已变化，请刷新后重试。
        </p>
      </el-alert>
      <template #footer
        ><el-button :disabled="studentBatchUpdating" @click="studentBatchVisible = false"
          >关闭</el-button
        ><el-button
          type="primary"
          :disabled="!parsedStudentIds.length || (!studentBatchStatus && !studentBatchTeam)"
          :loading="studentBatchUpdating"
          @click="handleStudentBatchUpdate"
          >确认批量修改</el-button
        ></template
      >
    </el-dialog>

    <el-dialog
      v-model="dialogVisible"
      :title="dialogType === 'add' ? '新增队员' : '编辑信息'"
      width="700px"
      :close-on-click-modal="false"
      class="member-dialog"
    >
      <el-form :model="form" ref="formRef" :rules="rules" label-width="100px" status-icon>
        <el-tabs type="border-card" class="form-tabs">
          <el-tab-pane label="基本资料">
            <div class="section-block">
              <el-row :gutter="20">
                <el-col :span="12">
                  <el-form-item label="真实姓名" prop="realName"
                    ><el-input v-model="form.realName"
                  /></el-form-item>
                </el-col>
                <el-col :span="12">
                  <el-form-item label="性别" prop="gender">
                    <el-radio-group v-model="form.gender">
                      <el-radio label="男">男</el-radio>
                      <el-radio label="女">女</el-radio>
                    </el-radio-group>
                  </el-form-item>
                </el-col>
                <el-col :span="12">
                  <el-form-item label="学号/账号" prop="username">
                    <el-input
                      v-model="form.username"
                      :disabled="dialogType === 'edit'"
                      placeholder="系统内账号，普通队员通过协会官网登录"
                    />
                  </el-form-item>
                </el-col>
                <el-col :span="12" v-if="dialogType === 'add'">
                  <el-form-item label="初始密码" prop="password">
                    <el-input
                      v-model="form.password"
                      type="password"
                      placeholder="默认无需填写"
                      show-password
                    />
                  </el-form-item>
                </el-col>
              </el-row>

              <el-divider content-position="left">联系方式</el-divider>
              <el-row :gutter="20">
                <el-col :span="12"
                  ><el-form-item label="手机号" prop="phone"
                    ><el-input v-model="form.phone" /></el-form-item
                ></el-col>
                <el-col :span="12"
                  ><el-form-item label="T恤尺寸"
                    ><el-select v-model="form.tsize" style="width: 100%"
                      ><el-option
                        v-for="s in tsizeOptions"
                        :key="s"
                        :label="s"
                        :value="s" /></el-select></el-form-item
                ></el-col>
                <el-col :span="24"
                  ><el-form-item label="邮箱" prop="email"
                    ><el-input v-model="form.email" /></el-form-item
                ></el-col>
                <el-col :span="24"
                  ><el-form-item label="身份证" prop="idCard"
                    ><el-input v-model="form.idCard" /></el-form-item
                ></el-col>
              </el-row>
            </div>
          </el-tab-pane>

          <el-tab-pane label="学籍与身份">
            <div class="section-block">
              <el-row :gutter="20">
                <el-col :span="12"
                  ><el-form-item label="学院"><el-input v-model="form.college" /></el-form-item
                ></el-col>
                <el-col :span="12"
                  ><el-form-item label="专业"><el-input v-model="form.professional" /></el-form-item
                ></el-col>
                <el-col :span="12"
                  ><el-form-item label="年级"
                    ><el-input v-model="form.grade" placeholder="如: 2021级" /></el-form-item
                ></el-col>
                <el-col :span="12"
                  ><el-form-item label="学号"><el-input v-model="form.studentId" /></el-form-item
                ></el-col>
              </el-row>
              <el-divider />
              <el-row :gutter="20">
                <el-col :span="12">
                  <el-form-item label="队内角色" prop="role">
                    <el-select v-model="form.role" style="width: 100%">
                      <el-option v-for="r in roleOptions" :key="r" :label="r" :value="r" />
                    </el-select>
                  </el-form-item>
                </el-col>
                <el-col :span="12">
                  <el-form-item label="所在队伍" prop="trainingTeam">
                    <el-select v-model="form.trainingTeam" style="width: 100%">
                      <el-option
                        v-for="team in trainingTeamOptions"
                        :key="team.value"
                        :label="team.label"
                        :value="team.value"
                      />
                    </el-select>
                  </el-form-item>
                </el-col>
                <el-col :span="12">
                  <el-form-item label="当前状态" prop="status">
                    <el-radio-group v-model="form.status">
                      <el-radio-button label="Active">在役</el-radio-button>
                      <el-radio-button label="Retired">⭐已退役</el-radio-button>
                    </el-radio-group>
                  </el-form-item>
                </el-col>
              </el-row>
            </div>
          </el-tab-pane>

          <el-tab-pane label="竞赛账号">
            <div class="section-block">
              <el-alert
                title="请准确填写各 OJ 的账号 ID 或 用户名，以便爬虫统计"
                type="info"
                :closable="false"
                show-icon
                style="margin-bottom: 15px"
              />
              <el-row :gutter="20">
                <el-col :span="12"
                  ><el-form-item label="Codeforces"
                    ><el-input v-model="form.ojInfo.cf" placeholder="用户名" /></el-form-item
                ></el-col>
                <el-col :span="12"
                  ><el-form-item label="AtCoder"
                    ><el-input v-model="form.ojInfo.at" placeholder="用户名" /></el-form-item
                ></el-col>
                <el-col :span="12"
                  ><el-form-item label="牛客"
                    ><el-input v-model="form.ojInfo.nc" placeholder="UID (数字)" /></el-form-item
                ></el-col>
                <el-col :span="12"
                  ><el-form-item label="洛谷"
                    ><el-input v-model="form.ojInfo.lg" placeholder="用户名" /></el-form-item
                ></el-col>
                <el-col :span="12"
                  ><el-form-item label="协会 OJ"
                    ><el-input
                      v-model="form.ojInfo.cwnuoj"
                      placeholder="UID (数字)" /></el-form-item
                ></el-col>
                <el-col :span="12"
                  ><el-form-item label="vjudge"
                    ><el-input v-model="form.ojInfo.vjudge" placeholder="用户名" /></el-form-item
                ></el-col>
              </el-row>
            </div>
          </el-tab-pane>
        </el-tabs>
      </el-form>
      <template #footer>
        <div class="dialog-footer">
          <el-button @click="dialogVisible = false">取 消</el-button>
          <el-button type="primary" @click="submitForm" :loading="submitting">
            {{ dialogType === 'add' ? '确认创建' : '保存修改' }}
          </el-button>
        </div>
      </template>
    </el-dialog>

    <el-dialog v-model="viewVisible" title="队员详细档案" width="600px" destroy-on-close>
      <div v-if="currentUser" class="user-profile">
        <div class="profile-header">
          <div class="header-left">
            <el-avatar :size="64" v-if="currentUser.avatar" :src="currentUser.avatar" />
            <el-avatar :size="64" style="font-size: 22px" v-else>{{
              currentUser.realName.charAt(0)
            }}</el-avatar>
            <div class="header-info">
              <h2 class="real-name">
                {{ currentUser.realName }}
                <el-tag size="small" :type="getRoleType(currentUser.role)">{{
                  formatRole(currentUser.role)
                }}</el-tag>
              </h2>
              <p class="username">@{{ currentUser.username }}</p>
            </div>
          </div>
          <div class="header-right">
            <div class="rating-box">
              <div class="label">Total Rating</div>
              <div class="val">{{ currentUser.rating || 0 }}</div>
            </div>
          </div>
        </div>

        <el-divider />

        <el-descriptions :column="2" border>
          <el-descriptions-item label="学号">{{ currentUser.studentId }}</el-descriptions-item>
          <el-descriptions-item label="学院">{{ currentUser.college }}</el-descriptions-item>
          <el-descriptions-item label="专业">{{ currentUser.professional }}</el-descriptions-item>
          <el-descriptions-item label="年级">{{ currentUser.grade }}</el-descriptions-item>
          <el-descriptions-item label="队伍">
            {{ formatTrainingTeam(currentUser.trainingTeam) }}
          </el-descriptions-item>
          <el-descriptions-item label="性别">{{ currentUser.gender }}</el-descriptions-item>
          <el-descriptions-item label="手机号">{{ currentUser.phone }}</el-descriptions-item>
          <el-descriptions-item label="邮箱" :span="2">{{
            currentUser.email
          }}</el-descriptions-item>
          <el-descriptions-item label="状态">
            <el-tag :type="currentUser.status === 'Active' ? 'success' : 'primary'" size="small">
              {{ currentUser.status === 'Active' ? '现役' : '⭐已退役' }}
            </el-tag>
          </el-descriptions-item>
          <el-descriptions-item label="活跃系数">
            {{ currentUser.ratingInfo?.activeCoefficient || 1.0 }}
          </el-descriptions-item>
        </el-descriptions>

        <h4 style="margin-top: 20px; margin-bottom: 10px">积分构成</h4>
        <el-descriptions :column="3" direction="vertical" border>
          <el-descriptions-item label="比赛分 (Contest)">
            <span style="color: #409eff; font-weight: bold">{{
              currentUser.ratingInfo?.contest || 0
            }}</span>
          </el-descriptions-item>
          <el-descriptions-item label="刷题分 (Practice)">
            <span style="color: #e6a23c; font-weight: bold">{{
              currentUser.ratingInfo?.problem || 0
            }}</span>
          </el-descriptions-item>
          <el-descriptions-item label="历史继承 (Legacy)">
            <span style="color: #909399">{{ currentUser.ratingInfo?.legacy || 0 }}</span>
          </el-descriptions-item>
        </el-descriptions>

        <h4 style="margin-top: 20px; margin-bottom: 10px">协会官网身份（与学校 OJ 账号独立）</h4>
        <el-descriptions :column="1" border>
          <el-descriptions-item label="协会官网账号">{{
            currentUser.associationIdentity?.studentId === currentUser.studentId
              ? currentUser.associationIdentity?.account
              : '尚未绑定，请队员使用官网账号重新登录'
          }}</el-descriptions-item>
          <el-descriptions-item label="协会官网用户 ID">{{
            currentUser.associationIdentity?.studentId === currentUser.studentId
              ? currentUser.associationIdentity?.userId
              : '未绑定'
          }}</el-descriptions-item>
        </el-descriptions>
        <h4 style="margin-top: 20px; margin-bottom: 10px">OJ 账号绑定</h4>
        <el-descriptions :column="1" border>
          <el-descriptions-item label="Codeforces">
            {{ currentUser.ojInfo?.cf || '未绑定' }}
          </el-descriptions-item>
          <el-descriptions-item label="AtCoder">
            {{ currentUser.ojInfo?.at || '未绑定' }}
          </el-descriptions-item>
          <el-descriptions-item label="牛客">
            {{ currentUser.ojInfo?.nc || '未绑定' }}
          </el-descriptions-item>
          <el-descriptions-item label="洛谷">
            {{ currentUser.ojInfo?.lg || '未绑定' }}
          </el-descriptions-item>
          <el-descriptions-item label="学校 OJ 用户 ID">
            {{ currentUser.ojInfo?.cwnuoj || '未绑定' }}
          </el-descriptions-item>
          <el-descriptions-item label="vjudge">
            {{ currentUser.ojInfo?.vjudge || '未绑定' }}
          </el-descriptions-item>
        </el-descriptions>
      </div>
      <template #footer>
        <el-button @click="viewVisible = false">关闭</el-button>
      </template>
    </el-dialog>

    <el-dialog
      v-model="contestDialogVisible"
      :title="`🏆 ${contestCurrentUser?.realName || ''} 的官网认证荣誉`"
      width="1000px"
      destroy-on-close
      top="5vh"
    >
      <UserContestHistory v-if="contestCurrentUser" :target-id="contestCurrentUser._id" />
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, onUnmounted, reactive, computed, watch } from 'vue'
import {
  getMembersApi,
  addMemberApi,
  deleteMemberApi,
  updateMemberApi,
  batchUpdateMembersApi,
  type BatchMemberUpdateResult,
  exportActiveMembersApi,
  getUserDetailApi,
  refreshUserSolvedApi,
} from '@/api'
import type { TrainingTeam, Status, User, Role, TShirtSize, UserParams } from '@/types/user'
import { Search, Refresh, Plus, Edit, RefreshRight, View, Download } from '@element-plus/icons-vue'
import {
  ElMessage,
  ElMessageBox,
  type FormInstance,
  type FormRules,
  type TableInstance,
} from 'element-plus'
import BatchRefreshDrawer from './components/BatchRefreshDrawer.vue'
import UserContestHistory from './components/UserContestHistory.vue'
import { resetUserPasswordApi } from '@/api/config'
import { useUserStore } from '@/stores/user'

const roleOptions: Role[] = ['Captain', 'Vice-Captain', 'Student-Coach', 'Member']
const tsizeOptions: TShirtSize[] = ['S', 'M', 'L', 'XL', 'XXL', 'XXXL', 'XXXXL']
const trainingTeamOptions: Array<{ label: string; value: TrainingTeam }> = [
  { label: '一队', value: 'First' },
  { label: '二队', value: 'Second' },
]

const loading = ref(false)
const loadFailed = ref(false)
const tableMedia = window.matchMedia('(max-width: 768px)')
const isCompactTable = ref(tableMedia.matches)
const updateCompactTable = (event: MediaQueryListEvent) => {
  isCompactTable.value = event.matches
}
const submitting = ref(false)
const batchUpdating = ref(false)
const exporting = ref(false)
const tableData = ref<User[]>([])
const selectedMembers = ref<User[]>([])
const batchTrainingTeam = ref<TrainingTeam>()
const batchStatus = ref<Status>()
const memberTable = ref<TableInstance>()
const studentBatchVisible = ref(false)
const studentBatchUpdating = ref(false)
const batchStudentText = ref('')
const studentBatchStatus = ref<Status>()
const studentBatchTeam = ref<TrainingTeam>()
const studentBatchResult = ref<BatchMemberUpdateResult | null>(null)
const parsedStudentIds = computed(() => [
  ...new Set(
    batchStudentText.value
      .split(/\r\n?|\n/)
      .map((line) => line.trim())
      .filter(Boolean),
  ),
])
watch([batchStudentText, studentBatchStatus, studentBatchTeam], () => {
  studentBatchResult.value = null
})
const canSelectMember = (user: User) =>
  user.role !== 'Teacher' && user.username !== 'admin' && !batchUpdating.value && !loading.value
const dialogVisible = ref(false)
const viewVisible = ref(false)
const currentUser = ref<User | null>(null)
const dialogType = ref<'add' | 'edit'>('add')
const formRef = ref<FormInstance>()
const pagination = reactive({
  page: 1,
  pageSize: 10,
  total: 0,
})
const batchDrawerRef = ref()
const userStore = useUserStore()

const filterForm = reactive<Record<string, string>>({
  username: '',
  realName: '',
  college: '',
  grade: '',
  gender: '',
  role: '',
  status: '',
  trainingTeam: '',
})
const hasActiveFilters = computed(() =>
  Object.values(filterForm).some((value) => typeof value === 'string' && Boolean(value.trim())),
)
let searchTimer: ReturnType<typeof setTimeout> | undefined
let requestId = 0
let resettingFilters = false
let disposed = false

const initialForm: User = {
  username: '',
  realName: '',
  avatar: '',
  gender: '男',
  college: '',
  professional: '',
  grade: '',
  studentId: '',
  phone: '',
  idCard: '',
  email: '',
  tsize: 'L',
  role: 'Member',
  status: 'Active',
  trainingTeam: 'Second',
  rating: 0,
  problemNumber: 0,
  createdAt: '',
  ojInfo: { cf: '', at: '', nc: '', lg: '', cwnuoj: '', vjudge: '' },
}

const form = reactive<User>(JSON.parse(JSON.stringify(initialForm)))

const rules = reactive<FormRules<User>>({
  username: [{ required: true, message: '必须填写登录账号', trigger: 'blur' }],
  role: [{ required: true, message: '必须选择角色', trigger: 'change' }],
  status: [{ required: true, message: '必须选择状态', trigger: 'change' }],
  trainingTeam: [{ required: true, message: '必须选择所在队伍', trigger: 'change' }],
  realName: [{ required: true, message: '真实姓名必填', trigger: 'blur' }],
  gender: [{ required: true, message: '性别必选', trigger: 'change' }],
  tsize: [{ required: true, message: 'T恤尺寸必选', trigger: 'change' }],
  idCard: [{ required: true, message: '身份证号必填', trigger: 'blur' }],
  phone: [{ required: true, message: '手机号必填', trigger: 'blur' }],
  email: [{ required: true, message: '邮箱必填', trigger: 'blur' }],
  studentId: [{ required: true, message: '学号必填', trigger: 'blur' }],
  grade: [{ required: true, message: '年级必填', trigger: 'blur' }],
  college: [{ required: true, message: '学院必填', trigger: 'blur' }],
  professional: [{ required: true, message: '专业必填', trigger: 'blur' }],
})

const handleOpenBatchRefresh = () => {
  batchDrawerRef.value?.open()
}

// 🟢 [修复] 查看详情逻辑
const handleView = async (row: User) => {
  try {
    const res = await getUserDetailApi(row._id!)
    currentUser.value = res
    viewVisible.value = true
  } catch (error) {
    console.error(error)
    ElMessage.error('获取详情失败')
  }
}

const updateProblemSolved = async (row: User) => {
  try {
    await ElMessageBox.confirm(`确定要重新同步 ${row.realName} 的刷题总数吗?`, '提示', {
      type: 'primary',
    })
    try {
      const res = await refreshUserSolvedApi(row._id as string)
      if (res.errors.length > 0) {
        ElMessage.warning(
          `${row.realName} 部分同步成功, 新增 ${res.increment} 题， 失败信息: ${res.errors}`,
        )
      } else {
        ElMessage.success(`${row.realName} 同步成功, 新增: ${res.increment} 题`)
      }
    } catch (error: any) {
      console.log(error)
    }
    fetchData()
  } catch (e: any) {
    console.log(e)
  }
}

// 🟢 [修复] 类型改为 User
const handleResetPassword = async (row: User) => {
  try {
    const { value } = await ElMessageBox.prompt(
      `请输入为 "${row.realName}" 设置的新密码：`,
      '重置密码 (管理员)',
      {
        confirmButtonText: '确定重置',
        cancelButtonText: '取消',
        inputType: 'text',
        inputPlaceholder: '例如: 123456',
        inputValidator: (val) => {
          if (!val || val.length < 6) return '密码长度至少6位'
          return true
        },
      },
    )
    if (row._id) {
      await resetUserPasswordApi({ userId: row._id, newPassword: value })
      ElMessage.success(`成功将 ${row.realName} 的密码重置`)
    }
  } catch (e) {
    if (e !== 'cancel') ElMessage.error('重置失败')
  }
}

const getRoleType = (role: Role) => {
  if (role === 'Teacher') return 'danger'
  if (role === 'Captain') return 'warning'
  if (role === 'Vice-Captain') return 'warning'
  if (role === 'Student-Coach') return 'primary'
  return 'info'
}

const formatTrainingTeam = (team?: TrainingTeam) => {
  const map: Record<TrainingTeam, string> = {
    First: '一队',
    Second: '二队',
  }
  return team ? map[team] : '未分队'
}

const getTrainingTeamType = (team?: TrainingTeam) => {
  if (team === 'First') return 'success'
  if (team === 'Second') return 'primary'
  return 'info'
}

const handleSelectionChange = (rows: User[]) => {
  selectedMembers.value = rows
}

const hasBatchSkipped = (result: BatchMemberUpdateResult) =>
  result.notFound.length + result.protected.length + result.changedDuringUpdateCount > 0
const notifyBatchResult = (result: BatchMemberUpdateResult) => {
  const text = `已匹配 ${result.matchedCount} 名，实际修改 ${result.modifiedCount} 名，${result.unchangedCount} 名原本已是目标状态`
  if (!result.matchedCount || hasBatchSkipped(result))
    ElMessage.warning(`${text}；未找到或不可修改 ${result.requestedCount - result.matchedCount} 名`)
  else ElMessage.success(text)
}
const handleBatchUpdateMembers = async () => {
  const userIds = selectedMembers.value
    .map((user) => user._id)
    .filter((id): id is string => Boolean(id))
  if (!userIds.length || (!batchStatus.value && !batchTrainingTeam.value) || batchUpdating.value)
    return
  batchUpdating.value = true
  try {
    const result = await batchUpdateMembersApi({
      userIds,
      ...(batchStatus.value ? { status: batchStatus.value } : {}),
      ...(batchTrainingTeam.value ? { trainingTeam: batchTrainingTeam.value } : {}),
    })
    notifyBatchResult(result)
    batchStatus.value = undefined
    batchTrainingTeam.value = undefined
    memberTable.value?.clearSelection()
    pagination.page = 1
    await fetchData()
  } catch (error) {
    console.error(error)
  } finally {
    batchUpdating.value = false
  }
}
const handleStudentBatchUpdate = async () => {
  const studentIds = parsedStudentIds.value
  if (
    studentBatchUpdating.value ||
    !studentIds.length ||
    (!studentBatchStatus.value && !studentBatchTeam.value)
  )
    return
  if (
    studentIds.length > 1000 ||
    studentIds.some((id) => id.length > 64 || /[\s,，;；]/.test(id))
  ) {
    ElMessage.warning('请一行填写一个学号，不要使用逗号或空格分隔，每次最多 1000 个')
    return
  }
  studentBatchUpdating.value = true
  try {
    const result = await batchUpdateMembersApi({
      studentIds,
      ...(studentBatchStatus.value ? { status: studentBatchStatus.value } : {}),
      ...(studentBatchTeam.value ? { trainingTeam: studentBatchTeam.value } : {}),
    })
    studentBatchResult.value = result
    notifyBatchResult(result)
    pagination.page = 1
    await fetchData()
  } catch (error) {
    console.error(error)
  } finally {
    studentBatchUpdating.value = false
  }
}

const escapeExcelCell = (value: unknown) => {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

type ExcelCell = string | { value: string; text?: boolean }

const renderExcelCell = (cell: ExcelCell) => {
  const value = typeof cell === 'string' ? cell : cell.value
  const textStyle =
    typeof cell === 'string' || !cell.text ? '' : ' style=\'mso-number-format:"\\@";\''
  return `<td${textStyle}>${escapeExcelCell(value)}</td>`
}

const asTextCell = (value: unknown): ExcelCell => ({ value: String(value ?? ''), text: true })

const downloadExcelFile = (filename: string, rows: ExcelCell[][]) => {
  const tableRows = rows.map((row) => `<tr>${row.map(renderExcelCell).join('')}</tr>`).join('')
  const content = `
    <html>
      <head>
        <meta charset="UTF-8" />
      </head>
      <body>
        <table>${tableRows}</table>
      </body>
    </html>
  `
  const blob = new Blob(['\ufeff', content], { type: 'application/vnd.ms-excel;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')

  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

const handleExportActiveMembers = async () => {
  exporting.value = true
  try {
    const activeMembers = await exportActiveMembersApi()

    if (activeMembers.length === 0) {
      return ElMessage.warning('暂无现役队员可导出')
    }

    const rows = [
      [
        '姓名',
        '学号',
        '登录账号',
        '性别',
        '学院',
        '专业',
        '年级',
        '队伍',
        '角色',
        '手机号',
        '身份证号',
        '邮箱',
        'T恤尺寸',
        'Codeforces账号',
        'AtCoder账号',
        '牛客账号',
        '洛谷账号',
        '校内OJ账号',
        'VJudge账号',
        'Codeforces刷题数',
        'AtCoder刷题数',
        '牛客刷题数',
        '洛谷刷题数',
        '校内OJ刷题数',
        '总刷题数',
      ],
      ...activeMembers.map((member) => [
        member.realName,
        asTextCell(member.studentId),
        asTextCell(member.username),
        member.gender,
        member.college,
        member.professional,
        member.grade,
        formatTrainingTeam(member.trainingTeam),
        formatRole(member.role),
        asTextCell(member.phone),
        asTextCell(member.idCard),
        member.email,
        member.tsize,
        asTextCell(member.ojInfo?.cf),
        asTextCell(member.ojInfo?.at),
        asTextCell(member.ojInfo?.nc),
        asTextCell(member.ojInfo?.lg),
        asTextCell(member.ojInfo?.cwnuoj),
        asTextCell(member.ojInfo?.vjudge),
        String(member.ojStats?.codeforces ?? 0),
        String(member.ojStats?.atcoder ?? 0),
        String(member.ojStats?.nowcoder ?? 0),
        String(member.ojStats?.luogu ?? 0),
        String(member.ojStats?.cwnuoj ?? 0),
        String(member.problemNumber ?? 0),
      ]),
    ]

    const date = new Date().toISOString().slice(0, 10)
    downloadExcelFile(`现役队员名单-${date}.xls`, rows)
    ElMessage.success(`已导出 ${activeMembers.length} 名现役队员`)
  } catch (error) {
    console.error(error)
    ElMessage.error('导出现役队员失败')
  } finally {
    exporting.value = false
  }
}

const fetchData = async () => {
  clearTimeout(searchTimer)
  const currentRequest = ++requestId
  loading.value = true
  loadFailed.value = false
  const filterText = (key: string) => (filterForm[key] || '').trim()
  const params: UserParams = {
    page: pagination.page,
    pageSize: pagination.pageSize,
    ...(filterText('username') && { account: filterText('username') }),
    ...(filterText('realName') && { realName: filterText('realName') }),
    ...(filterText('college') && { college: filterText('college') }),
    ...(filterText('grade') && { grade: filterText('grade') }),
    ...(filterForm.gender && { gender: filterForm.gender }),
    ...(filterForm.role && { role: filterForm.role }),
    ...(filterForm.status && { status: filterForm.status }),
    ...(filterForm.trainingTeam && { trainingTeam: filterForm.trainingTeam }),
  }
  try {
    const res = await getMembersApi(params)
    if (disposed || currentRequest !== requestId) return
    // A zero-result response only updates the table; never reset filterForm.
    memberTable.value?.clearSelection()
    tableData.value = res.list
    pagination.total = res.total
  } catch (error) {
    if (!disposed && currentRequest === requestId) loadFailed.value = true
    console.error(error)
  } finally {
    if (!disposed && currentRequest === requestId) loading.value = false
  }
}

const handleSearch = () => {
  pagination.page = 1
  fetchData()
}

const handleReset = () => {
  resettingFilters = true
  Object.keys(filterForm).forEach((key) => (filterForm[key] = ''))
  resettingFilters = false
  pagination.page = 1
  fetchData()
}

watch(
  () => [filterForm.username, filterForm.realName, filterForm.college, filterForm.grade],
  () => {
    if (resettingFilters) return
    clearTimeout(searchTimer)
    ++requestId // Invalidate old responses as soon as typing changes the query.
    pagination.page = 1
    loading.value = true
    searchTimer = setTimeout(() => {
      void fetchData()
    }, 300)
  },
  { flush: 'sync' },
)

watch(
  () => [filterForm.gender, filterForm.status, filterForm.role, filterForm.trainingTeam],
  () => {
    if (!resettingFilters) handleSearch()
  },
  { flush: 'sync' },
)

const handleSizeChange = (val: number) => {
  pagination.pageSize = val
  fetchData()
}

const handlePageChange = (val: number) => {
  pagination.page = val
  fetchData()
}

const openDialog = (type: 'add' | 'edit', row?: User) => {
  dialogType.value = type
  dialogVisible.value = true
  if (type === 'add') {
    Object.assign(form, JSON.parse(JSON.stringify(initialForm)))
    form.rating = 0
    form.problemNumber = 0
    delete form._id
    setTimeout(() => formRef.value?.clearValidate(), 0)
  } else if (row) {
    Object.assign(form, JSON.parse(JSON.stringify(row)))
    if (!form.ojInfo) form.ojInfo = {}
  }
}

// 移除错误的 return 语句
const submitForm = async () => {
  if (!formRef.value) return
  await formRef.value.validate(async (valid) => {
    if (valid) {
      submitting.value = true
      try {
        if (dialogType.value === 'add') {
          await addMemberApi(form)
          ElMessage.success('添加成功')
        } else {
          const id = form._id
          if (!id) {
            ElMessage.error('无 ID')
            return // 这里的 return 在 catch 外面是可以的，或者抛出异常
          }
          await updateMemberApi(id, form)
          ElMessage.success('修改已保存')
        }
        dialogVisible.value = false
        fetchData()
      } catch (err) {
        ElMessage.error(`系统错误: ${err}`)
      } finally {
        submitting.value = false
      }
    } else {
      ElMessage.error('请检查必填项')
      // 删除了这里的 return
    }
  })
}

const handleDelete = (row: User) => {
  ElMessageBox.confirm(`确定要删除 ${row.realName} 吗?`, '警告', { type: 'warning' }).then(
    async () => {
      await deleteMemberApi(row.studentId)
      ElMessage.success('删除成功')
      fetchData()
    },
  )
}

// 角色转中文
const formatRole = (role: string) => {
  const map: Record<string, string> = {
    Teacher: '指导教师',
    Member: '队员',
    Captain: '队长',
    'Vice-Captain': '副队长',
    'Student-Coach': '学生教练',
  }
  return map[role] || role
}

// 🟢 弹窗控制
const contestDialogVisible = ref(false)
const contestCurrentUser = ref<User>()

// 打开弹窗
const openHistoryDialog = (row: User) => {
  contestCurrentUser.value = row
  contestDialogVisible.value = true
}

onMounted(() => {
  tableMedia.addEventListener('change', updateCompactTable)
  fetchData()
})
onUnmounted(() => {
  disposed = true
  ++requestId
  clearTimeout(searchTimer)
  tableMedia.removeEventListener('change', updateCompactTable)
})
</script>

<style scoped lang="scss">
.batch-student-input {
  margin-top: 16px;
}
.batch-input-summary {
  font-size: 13px;
  color: #909399;
}
.batch-fields {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}
.batch-fields :deep(.el-select) {
  width: 100%;
}
.batch-result-ids {
  overflow-wrap: anywhere;
}

.member-list-container {
  padding: 0;
  min-width: 0;
  max-width: 100%;
  .filter-card {
    margin-bottom: 16px;
    border: 1px solid #e9edf5;
    background: linear-gradient(180deg, #f8faff 0%, #ffffff 65%);
    :deep(.el-card__body) {
      padding: 22px 24px 18px;
    }
    .filter-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 16px;
      margin-bottom: 20px;
      .action-area {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 8px;
      }
      .action-area :deep(.el-button) {
        margin-left: 0;
      }
      h3 {
        margin: 0;
        font-size: 18px;
        color: #303133;
      }
      .subtitle {
        display: block;
        font-size: 13px;
        color: #909399;
        margin-top: 6px;
      }
    }
    .filter-form {
      .filter-grid {
        display: grid;
        grid-template-columns: repeat(4, minmax(0, 1fr));
        gap: 18px 20px;
      }
      :deep(.el-form-item) {
        margin: 0;
        min-width: 0;
      }
      :deep(.el-form-item__label) {
        margin-bottom: 8px;
        color: #606266;
        font-size: 13px;
        font-weight: 500;
        line-height: 20px;
      }
      :deep(.el-input),
      :deep(.el-select) {
        width: 100%;
      }
      :deep(.el-input__wrapper),
      :deep(.el-select__wrapper) {
        min-height: 38px;
        box-sizing: border-box;
        border-radius: 8px;
      }
      .filter-footer {
        display: flex;
        align-items: center;
        justify-content: space-between;
        flex-wrap: wrap;
        gap: 12px;
        margin-top: 22px;
        padding-top: 16px;
        border-top: 1px solid #edf0f6;
      }
      .filter-summary {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 8px 16px;
        font-size: 13px;
        color: #909399;
      }
      .filter-summary strong {
        color: #409eff;
        font-weight: 600;
      }
      .live-filter-hint {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        color: #606266;
      }
      .live-filter-dot {
        width: 6px;
        height: 6px;
        border-radius: 50%;
        background: #67c23a;
      }
    }
  }
  .table-card {
    border: none;
    min-width: 0;
    :deep(.el-card__body) {
      min-width: 0;
    }
    .member-table {
      width: 100%;
      max-width: 100%;
    }
    :deep(.member-table .cell) {
      white-space: nowrap;
    }
    .row-actions {
      display: flex;
      justify-content: center;
      align-items: center;
      flex-wrap: wrap;
      gap: 8px;
      :deep(.el-button) {
        margin-left: 0;
      }
    }
    .batch-toolbar {
      display: flex;
      align-items: center;
      justify-content: flex-end;
      gap: 12px;
      margin-bottom: 14px;
      flex-wrap: wrap;
    }
    .batch-summary {
      color: #606266;
      font-size: 13px;
    }
    .batch-team-select {
      width: 180px;
    }
    .name-text {
      font-weight: 600;
      color: #303133;
    }
    .info-cell {
      .info-row {
        display: flex;
        align-items: center;
        gap: 8px;
        margin-bottom: 4px;
      }
      .sub-text {
        font-size: 12px;
        color: #909399;
      }
      .gender-tag {
        font-size: 12px;
        &.male {
          color: #409eff;
        }
        &.female {
          color: #f56c6c;
        }
      }
    }
    .rating-num {
      font-weight: bold;
      color: #67c23a;
    }
    .problem-num {
      font-weight: bold;
      color: #e6a23c;
    }
    .last-solve {
      font-weight: bold;
      color: #909399;
    }
  }
  .pagination-wrapper {
    margin-top: 20px;
    display: flex;
    justify-content: flex-end;
  }
}

@media screen and (max-width: 1200px) {
  .member-list-container .filter-card .filter-form .filter-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media screen and (max-width: 600px) {
  .member-list-container .filter-card {
    :deep(.el-card__body) {
      padding: 18px 16px;
    }
    .filter-form .filter-grid {
      gap: 14px;
    }
    .filter-form .filter-grid > :nth-child(-n + 4) {
      grid-column: 1 / -1;
    }
    .filter-form .filter-footer {
      align-items: flex-start;
    }
  }
}

/* 详情弹窗样式 */
@media screen and (max-width: 1024px) {
  .member-list-container {
    .filter-card {
      .filter-header {
        align-items: flex-start;
        gap: 14px;

        .title-area {
          min-width: 0;
        }

        .action-area {
          display: flex;
          flex-wrap: wrap;
          gap: 8px;
          justify-content: flex-start;

          .el-button {
            margin-left: 0;
          }
        }
      }
    }

    .table-card {
      .batch-toolbar {
        justify-content: flex-start;
      }
    }
  }
}

@media screen and (max-width: 768px) {
  .member-list-container {
    .filter-card {
      .filter-header {
        flex-direction: column;
        margin-bottom: 14px;
        padding-bottom: 12px;

        h3 {
          font-size: 17px;
        }

        .subtitle {
          display: block;
          margin: 4px 0 0;
          line-height: 1.5;
        }

        .action-area {
          width: 100%;

          .el-button {
            flex: 1 1 calc(50% - 8px);
          }
        }
      }
    }

    .table-card {
      :deep(.el-card__body) {
        padding-left: 0;
        padding-right: 0;
      }

      .batch-toolbar {
        padding: 0 12px;
        align-items: stretch;

        .batch-summary {
          width: 100%;
        }

        .batch-team-select,
        .el-button {
          flex: 1 1 100%;
          width: 100%;
        }
      }
    }

    .pagination-wrapper {
      justify-content: center;
      padding: 0 10px 4px;
    }
  }
}

@media screen and (max-width: 480px) {
  .member-list-container {
    .filter-card {
      .filter-header .action-area .el-button {
        flex-basis: 100%;
      }
    }
  }
}

.user-profile {
  .profile-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 20px;
    .header-left {
      display: flex;
      align-items: center;
      gap: 15px;
      .real-name {
        margin: 0;
        font-size: 20px;
        font-weight: bold;
        display: flex;
        align-items: center;
        gap: 8px;
      }
      .username {
        margin: 4px 0 0 0;
        color: #909399;
        font-size: 14px;
      }
    }
    .header-right {
      .rating-box {
        text-align: right;
        background: #f0f9eb;
        padding: 10px 20px;
        border-radius: 8px;
        color: #67c23a;
        .label {
          font-size: 12px;
          opacity: 0.8;
        }
        .val {
          font-size: 24px;
          font-weight: 800;
        }
      }
    }
  }
}

:deep(.el-tabs__content) {
  padding: 20px;
}
</style>
