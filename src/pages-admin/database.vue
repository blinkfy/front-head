<template>
    <view class="database-page" :class="{ 'database-light': !isDark }" v-if="adminUser">
        <!-- #ifdef APP-PLUS -->
        <AppConfirmDialog ref="appConfirmDialog" />
        <!-- #endif -->
        <!-- 动态科技背景 -->
        <view class="tech-background">
            <view class="grid-overlay"></view>
            <view class="floating-particles">
                <view class="particle" v-for="n in 12" :key="n" :style="{ animationDelay: (n * 0.5) + 's' }"></view>
            </view>
            <view class="circuit-lines">
                <view class="line horizontal"></view>
                <view class="line vertical"></view>
            </view>
            <view class="data-streams">
                <view class="stream" v-for="n in 6" :key="n"></view>
            </view>
        </view>

        <!-- 可滚动内容区域 -->
        <scroll-view class="database-scroll-container" scroll-y enable-back-to-top :scroll-with-animation="true" :scroll-into-view="relationScrollTarget"
            :show-scrollbar="false">
            <view class="database-container">

                <!-- 头部状态栏 -->
                <view class="status-bar">
                    <view class="safe-area-top"></view>
                    <view class="status-content">
                        <view class="back-btn" @click="goBack">
                            <ManifestIcon class="back-icon" id="back" :scale="1" />
                        </view>
                        <text class="title-text">数据库管理</text>
                        <view class="refresh-btn" @click="handleRefresh" :class="{ rotating: isRefreshing }">
                            <ManifestIcon id="refresh" />
                        </view>
                    </view>
                </view>

                <!-- 数据表选择卡片 -->
                <view id="database-relations" class="tables-card">
                    <view class="tables-header">
                        <view class="tables-header-left">
                            <text class="tables-title">表选择</text>
                            <text class="tables-subtitle">{{ currentTable ? getCurrentTableLabel() : '请选择表' }}</text>
                        </view>
                        <view class="table-view-switch"><view class="table-view-tab" :class="{ active: !showRelations }" @click="showRelations = false; tablesCollapsed = false">列表</view><view class="table-view-tab" :class="{ active: showRelations && relationMode === 'structure' }" @click="showRelations = true; relationMode = 'structure'; tablesCollapsed = false">表结构 E-R 图</view><view class="table-view-tab" :class="{ active: showRelations && relationMode === 'explore' }" @click="showRelations = true; relationMode = 'explore'; tablesCollapsed = false">关系探索</view></view>
                        <view class="sql-header-toggle sql-toggle-secondary" @click="sqlExpanded = !sqlExpanded">{{ sqlExpanded ? '收起 SQL' : 'SQL 查询' }}</view>
                        <view class="tables-toggle" @click="toggleTablesCollapsed">
                            <ManifestIcon class="tables-toggle-icon" id="chevron_down" :scale="1" :style="{ transform: tablesCollapsed ? 'rotate(0deg)' : 'rotate(180deg)' }" />
                        </view>
                    </view>
                    <view v-if="!tablesCollapsed && !showRelations" class="tables-grid">
                        <view class="table-item" v-for="table in tables" :key="table.name"
                            :class="{ active: currentTable === table.name }"
                            @click="selectTable(table)">
                            <ManifestIcon v-if="table.icon" class="table-icon" :id="table.icon" />
                            <view class="table-info">
                                <text class="table-name">{{ table.label }}</text>
                                <text class="table-count">{{ table.count }}</text>
                            </view>
                        </view>
                    </view>
                    <AdminDatabaseRelations v-if="!tablesCollapsed && showRelations" v-model:mode="relationMode" :tables="tables" :current="currentTable" :light="!isDark"
                        :user-id="relationUserId" :initial-message-field="initialMessageField" @message-field-consumed="initialMessageField = ''"
                        @select="selectRelationTable" @switch-table="selectTable" @field-focus="focusGraphField" @choose-user="chooseGraphUser" @exit-user="exitUserGraph" @user-records="openUserRecords" @account-insights="openAccountInsights" />
                </view>

                <AdminReadonlySql ref="sqlPanel" v-show="sqlExpanded" :light="!isDark" :dialect="databaseDialect" :list-sql="editorListSql" :list-sql-revision="listSqlRevision" :sync-sql="syncSqlToTable" @result="showSqlResult" @query-start="beginDirectSql" @query-end="directSqlPending = false" />

                <!-- 搜索栏 -->
                <view class="search-card" v-if="currentTable">
                    <view class="search-container">
                        <view class="search-icon"><ManifestIcon id="search" /></view>
                        <input class="search-input" :value="searchKeyword" :placeholder="getSearchPlaceholder()"
                            @input="handleSearchInput" @confirm="handleSearch" confirm-type="search" />
                        <view class="search-clear" v-if="searchKeyword" @click="clearSearch">
                            <ManifestIcon id="close" />
                        </view>
                        <view class="search-btn" @click="handleSearch">
                            <text>搜索</text>
                        </view>
                        <view v-if="databaseView === 'table'" class="filter-toggle" :class="{ active: activeFilterCount }" @click="upperFiltersExpanded = !upperFiltersExpanded">
                            {{ upperFiltersExpanded ? '收起筛选' : '筛选' }}<text v-if="activeFilterCount" class="filter-toggle-count">{{ activeFilterCount }}</text>
                            <text class="filter-toggle-arrow">{{ upperFiltersExpanded ? '▴' : '▾' }}</text>
                        </view>
                    </view>

                    <view v-if="databaseView === 'card' && currentColumnQuery.filters?.length" class="column-filter-notice" @click="setDatabaseView('table')">
                        已启用 {{ currentColumnQuery.filters.length }} 个列筛选{{ currentColumnQuery.columnsJoin === 'or' ? '（各列任意满足）' : '' }} · 切换表格查看
                    </view>

                    <!-- 时间筛选栏 -->
                    <view v-if="databaseView === 'card' || upperFiltersExpanded" class="filter-container">
                        <view v-if="upperDateField()" class="filter-item">
                            <view class="filter-label"><ManifestIcon id="challenge_calendar" /> 开始日期</view>
                            <picker mode="date" :value="startDate.slice(0, 10)" @change="onStartDateChange"
                                :end="endDate.slice(0, 10) || getCurrentDate()">
                                <view class="filter-picker">
                                    <text class="filter-value">{{ upperDateLabel('start', startDate) }}</text>
                                    <ManifestIcon class="picker-arrow" id="chevron_down" :scale="1.6" />
                                </view>
                            </picker>
                            <picker v-if="startDate && upperDateHasTime()" mode="time" :value="upperTime(startDate)" @change="onUpperTimeChange('start', $event)"><view class="upper-time-picker">时间 {{ upperTime(startDate) }} · 点击调整</view></picker>
                        </view>

                        <view v-if="upperDateField()" class="filter-item">
                            <view class="filter-label"><ManifestIcon id="challenge_calendar" /> 结束日期</view>
                            <picker mode="date" :value="endDate.slice(0, 10)" @change="onEndDateChange" :start="startDate.slice(0, 10)"
                                :end="getCurrentDate()">
                                <view class="filter-picker">
                                    <text class="filter-value">{{ upperDateLabel('end', endDate) }}</text>
                                    <ManifestIcon class="picker-arrow" id="chevron_down" :scale="1.6" />
                                </view>
                            </picker>
                            <picker v-if="endDate && upperDateHasTime()" mode="time" :value="upperTime(endDate)" @change="onUpperTimeChange('end', $event)"><view class="upper-time-picker">时间 {{ upperTime(endDate) }} · 点击调整</view></picker>
                        </view>

                        <!-- Messages表专属筛选 -->
                        <template v-if="currentTable === 'Message'">
                            <view class="filter-item">
                                <text class="filter-label">消息类型</text>
                                <picker :value="messageTypeFilterIndex" :range="messageTypeFilterOptions"
                                    range-key="label" @change="onMessageTypeFilterChange">
                                    <view class="filter-picker">
                                        <text class="filter-value">{{ upperFilterLabel('type', messageTypeFilterOptions, messageTypeFilterIndex) }}</text>
                                        <ManifestIcon class="picker-arrow" id="chevron_down" :scale="1.6" />
                                    </view>
                                </picker>
                            </view>

                            <view class="filter-item">
                                <view class="filter-label"><ManifestIcon id="visibility" :scale="1" /> 已读状态</view>
                                <picker :value="readStatusFilterIndex" :range="readStatusFilterOptions"
                                    range-key="label" @change="onReadStatusFilterChange">
                                    <view class="filter-picker">
                                        <text class="filter-value">{{ upperFilterLabel('isRead', readStatusFilterOptions, readStatusFilterIndex) }}</text>
                                        <ManifestIcon class="picker-arrow" id="chevron_down" :scale="1.6" />
                                    </view>
                                </picker>
                            </view>

                            <view class="filter-item">
                                <text class="filter-label">撤回状态</text>
                                <picker :value="withdrawStatusFilterIndex" :range="withdrawStatusFilterOptions"
                                    range-key="label" @change="onWithdrawStatusFilterChange">
                                    <view class="filter-picker">
                                        <text class="filter-value">{{ upperFilterLabel('isWithdraw', withdrawStatusFilterOptions, withdrawStatusFilterIndex) }}</text>
                                        <ManifestIcon class="picker-arrow" id="chevron_down" :scale="1.6" />
                                    </view>
                                </picker>
                            </view>

                            <view class="filter-item">
                                <view class="filter-label"><ManifestIcon id="delete" :scale="1" /> 发送者删除</view>
                                <picker :value="senderDeletedFilterIndex" :range="deletedFilterOptions"
                                    range-key="label" @change="onSenderDeletedFilterChange">
                                    <view class="filter-picker">
                                        <text class="filter-value">{{ upperFilterLabel('isDeletedBySender', deletedFilterOptions, senderDeletedFilterIndex) }}</text>
                                        <ManifestIcon class="picker-arrow" id="chevron_down" :scale="1.6" />
                                    </view>
                                </picker>
                            </view>

                            <view class="filter-item">
                                <view class="filter-label"><ManifestIcon id="delete" :scale="1" /> 接收者删除</view>
                                <picker :value="receiverDeletedFilterIndex" :range="deletedFilterOptions"
                                    range-key="label" @change="onReceiverDeletedFilterChange">
                                    <view class="filter-picker">
                                        <text class="filter-value">{{ upperFilterLabel('isDeletedByReceiver', deletedFilterOptions, receiverDeletedFilterIndex) }}</text>
                                        <ManifestIcon class="picker-arrow" id="chevron_down" :scale="1.6" />
                                    </view>
                                </picker>
                            </view>
                        </template>

                        <!-- Chat表专属筛选 -->
                        <template v-if="currentTable === 'Chat'">
                            <view class="filter-item">
                                <view class="filter-label"><ManifestIcon id="relationship_link_table" :scale="1" /> 关系类型</view>
                                <picker :value="relationshipFilterIndex" :range="relationshipFilterOptions"
                                    range-key="label" @change="onRelationshipFilterChange">
                                    <view class="filter-picker">
                                        <text class="filter-value">{{ upperFilterLabel('relationship', relationshipFilterOptions, relationshipFilterIndex) }}</text>
                                        <ManifestIcon class="picker-arrow" id="chevron_down" :scale="1.6" />
                                    </view>
                                </picker>
                            </view>

                            <view class="filter-item">
                                <view class="filter-label"><ManifestIcon id="notification_off" :scale="1" /> 勿扰状态</view>
                                <picker :value="muteFilterIndex" :range="muteFilterOptions"
                                    range-key="label" @change="onMuteFilterChange">
                                    <view class="filter-picker">
                                        <text class="filter-value">{{ upperFilterLabel('mute', muteFilterOptions, muteFilterIndex) }}</text>
                                        <ManifestIcon class="picker-arrow" id="chevron_down" :scale="1.6" />
                                    </view>
                                </picker>
                            </view>

                            <view class="filter-item">
                                <view class="filter-label"><ManifestIcon id="pin" :scale="1" /> 置顶状态</view>
                                <picker :value="topFilterIndex" :range="topFilterOptions"
                                    range-key="label" @change="onTopFilterChange">
                                    <view class="filter-picker">
                                        <text class="filter-value">{{ upperFilterLabel('top', topFilterOptions, topFilterIndex) }}</text>
                                        <ManifestIcon class="picker-arrow" id="chevron_down" :scale="1.6" />
                                    </view>
                                </picker>
                            </view>
                        </template>

                        <!-- History表专属筛选 -->
                        <template v-if="currentTable === 'History'">
                            <view class="filter-item">
                                <view class="filter-label"><ManifestIcon id="map_location" /> 来源</view>
                                <picker :value="sourceFilterIndex" :range="sourceFilterOptions"
                                    range-key="label" @change="onSourceFilterChange">
                                    <view class="filter-picker">
                                        <text class="filter-value">{{ upperFilterLabel('source', sourceFilterOptions, sourceFilterIndex) }}</text>
                                        <ManifestIcon class="picker-arrow" id="chevron_down" :scale="1.6" />
                                    </view>
                                </picker>
                            </view>
                        </template>

                        <!-- Device 表专属筛选 -->
                        <template v-if="currentTable === 'Device'">
                            <view class="filter-item">
                                <view class="filter-label"><ManifestIcon id="dark_success" /> 审核状态</view>
                                <picker :value="reviewFilterIndex" :range="reviewFilterOptions"
                                    range-key="label" @change="onReviewFilterChange">
                                    <view class="filter-picker">
                                        <text class="filter-value">{{ upperFilterLabel('review', reviewFilterOptions, reviewFilterIndex) }}</text>
                                        <ManifestIcon class="picker-arrow" id="chevron_down" :scale="1.6" />
                                    </view>
                                </picker>
                            </view>

                            <view class="filter-item">
                                <view class="filter-label"><ManifestIcon id="dark_online" /> 状态</view>
                                <picker :value="statusFilterIndex" :range="statusFilterOptions"
                                    range-key="label" @change="onStatusFilterChange">
                                    <view class="filter-picker">
                                        <text class="filter-value">{{ upperFilterLabel('status', statusFilterOptions, statusFilterIndex) }}</text>
                                        <ManifestIcon class="picker-arrow" id="chevron_down" :scale="1.6" />
                                    </view>
                                </picker>
                            </view>

                            <view class="filter-item">
                                <text class="filter-label">类型</text>
                                <picker :value="binTypeFilterIndex" :range="binTypeFilterOptions"
                                    range-key="label" @change="onBinTypeFilterChange">
                                    <view class="filter-picker">
                                        <text class="filter-value">{{ upperFilterLabel('type', binTypeFilterOptions, binTypeFilterIndex) }}</text>
                                        <ManifestIcon class="picker-arrow" id="chevron_down" :scale="1.6" />
                                    </view>
                                </picker>
                            </view>
                        </template>

                        <view class="filter-actions">
                            <view class="filter-reset-btn" @click="resetFilters">
                                <text>重置所有筛选</text>
                            </view>
                        </view>
                    </view>
                </view>

                <!-- 当前表数据展示 -->
                <view class="data-card sql-result-card" v-if="sqlResult">
                    <view class="data-header">
                        <text class="data-title">自定义 SQL 查询结果</text>
                        <view class="data-actions" v-if="currentTable && canEditCurrentTable()">
                            <template v-if="selectionMode && sqlEditable">
                                <text class="selection-count">已选{{ selectedRecordKeys.length }}条</text>
                                <view class="action-text-btn" @click="toggleSelectCurrentPage">{{ sqlGridRows.length && selectedRecordKeys.length === sqlGridRows.length ? '取消全选' : '全选结果' }}</view>
                                <view class="action-text-btn" :class="{ disabled: !selectedRecordKeys.length }" @click="openBulkEdit">批量编辑</view>
                                <view class="action-text-btn danger" :class="{ disabled: !selectedRecordKeys.length }" @click="handleBulkDelete">批量删除</view>
                                <view class="action-text-btn" @click="exitSelectionMode">完成</view>
                            </template>
                            <template v-else>
                                <view v-if="sqlEditable" class="action-text-btn" @click="enterSelectionMode">多选</view>
                                <view class="action-text-btn" @click="handleAdd">新增到{{ getCurrentTableLabel() }}</view>
                            </template>
                        </view>
                        <view class="action-text-btn" @click="returnToTable">返回数据表</view>
                    </view>
                    <text class="sql-result-info">{{ sqlDirectQuery ? 'SQL 查询 · 列筛选和排序与 SQL 同步' : '自定义 SQL 模式，当前表格筛选和排序未同步' }} · {{ sqlResult.rows.length }} 条结果{{ sqlResult.truncationReason === 'size' ? '（结果体积达到上限）' : sqlResult.truncated ? '（已达查询行数上限）' : '' }} · {{ sqlEditableFields.length ? '当前表字段可双击编辑，提交后生效' : sqlResult.dialect === 'sqlite' ? '结果只读，编辑请使用数据表' : '结果只读（需包含当前表主键及可编辑字段）' }}</text>
                    <view class="data-view-switch">
                        <text class="data-view-label">展示方式</text>
                        <view class="data-view-option" :class="{ active: databaseView === 'card' }" @click="setDatabaseView('card')">卡片</view>
                        <view class="data-view-option" :class="{ active: databaseView === 'table' }" @click="setDatabaseView('table')">表格</view>
                        <view v-if="databaseView === 'table'" class="data-view-option data-column-option" @click="sqlGrid?.toggleColumns()">选择列</view>
                    </view>
                    <AdminDatabaseGrid v-if="databaseView === 'table'" ref="sqlGrid" :light="!isDark" :table="currentTable || '__sql__'" :rows="sqlGridRows"
                        :schema="getGenericSchema(currentTable)" :sql-columns="sqlGridColumns" :editable="sqlEditable" :sql-row-actions="sqlEditable" :selection-mode="selectionMode" :is-selected="isRecordSelected"
                        :row-key="(_, index) => `sql:${index}`" :draft-key="getSelectionKey" :drafts="sqlEditable ? currentGridDrafts : {}"
                        :edit-fields="sqlEditableFields" :submitting="gridSubmitting"
                        :query-fields="sqlQueryFields" :column-query="sqlColumnQuery" @query-change="applySqlColumnQuery"
                        @stage="stageGridEdit" @submit="submitGridEdits" @discard="discardGridEdits" @edit="editSqlRecord" @delete="handleDelete" @select="toggleRecordSelection" />
                </view>
                <view id="database-records" class="data-card" v-else-if="currentTable">
                    <view v-if="insight?.hidden && userDrill" class="column-filter-notice" @click="insight.hidden = false">
                        返回{{ insight.kind === 'booking' ? '预约关联记录' : '账号分析' }} ›
                    </view>
                    <view v-else-if="showingUserDrill" class="column-filter-notice" @click="openUserGraph({ id: relationUserId })">
                        用户 #{{ relationUserId }} 的关联记录 · 返回图谱 ↑
                    </view>
                    <view class="data-header">
                        <text class="data-title">{{ getCurrentTableLabel() }}</text>
                        <text v-if="getTableMeta(currentTable)?.description" class="table-description">{{ getTableMeta(currentTable).description }}</text>
                        <view v-if="currentTable === 'AiSetting'" class="action-text-btn settings-link" @click="openAiSettings">前往 AI 服务设置</view>
                        <view v-if="currentTable === 'UserCost'" class="action-text-btn settings-link" @click="showCostSummary = true">成本汇总</view>
                        <view class="data-actions" v-if="canEditCurrentTable()">
                            <template v-if="selectionMode">
                                <text class="selection-count">已选{{ selectedRecordKeys.length }}条</text>
                                <view class="action-text-btn" @click="toggleSelectCurrentPage">
                                    {{ tableData.length && selectedRecordKeys.length === tableData.length ? '取消全选' : '全选本页' }}
                                </view>
                                <view class="action-text-btn" :class="{ disabled: !selectedRecordKeys.length }" @click="openBulkEdit">
                                    批量编辑
                                </view>
                                <view class="action-text-btn danger" :class="{ disabled: !selectedRecordKeys.length }" @click="handleBulkDelete">
                                    批量删除
                                </view>
                                <view class="action-text-btn" @click="exitSelectionMode">完成</view>
                            </template>
                            <template v-else>
                                <view class="action-text-btn" @click="enterSelectionMode">多选</view>
                                <view class="action-icon-btn" @click="handleAdd">
                                    <ManifestIcon id="add" :scale="1.5" />
                                </view>
                            </template>
                        </view>
                    </view>

                    <view class="data-view-switch">
                        <text class="data-view-label">展示方式</text>
                        <view class="data-view-option" :class="{ active: databaseView === 'card' }" @click="setDatabaseView('card')">卡片</view>
                        <view class="data-view-option" :class="{ active: databaseView === 'table' }" @click="setDatabaseView('table')">表格</view>
                        <text v-if="databaseView === 'table'" class="data-view-hint">双击单元格编辑</text>
                        <view v-if="databaseView === 'table'" class="data-view-option data-column-option" @click="databaseGrid?.toggleColumns()">选择列</view>
                    </view>
                    <AdminDatabaseGrid v-if="databaseView === 'table'" ref="databaseGrid" :light="!isDark" :table="currentTable" :rows="tableData"
                        :schema="getGenericSchema(currentTable)" :focus-column="graphColumn" :selection-mode="selectionMode"
                        :editable="canEditCurrentTable()" :is-selected="isRecordSelected" :row-key="getTableRowKey"
                        :image-fields="getFieldImages" :user-names="genericUserNames" :user-id-fields="genericUserIdFields"
                        :edit-fields="getInlineEditFields()" :drafts="currentGridDrafts" :draft-key="getSelectionKey" :submitting="gridSubmitting"
                        :column-query="currentColumnQuery" @query-change="applyColumnQuery"
                        @stage="stageGridEdit" @submit="submitGridEdits" @discard="discardGridEdits"
                        @edit="handleEdit" @delete="handleDelete" @select="toggleRecordSelection" @detail="recordDetail = $event" @user-graph="openUserGraph" @booking="openBookingInsights" @columns-change="onVisibleColumnsChange" />
                    <!-- 数据列表 -->
                    <view v-else class="data-list">
                        <view v-if="tableData.length > 0" class="data-item"
                            :class="{ selected: isRecordSelected(item), selectable: selectionMode }"
                            @click="handleDataItemClick(item, $event)" v-for="(item, index) in tableData"
                            :key="getTableRowKey(item, index)">
                            <!-- 左侧ID列（所有表统一显示） -->
                            <view class="data-id-column">
                                <view class="id-badge">
                                    <text class="id-number">{{ getTableRowId(item) }}</text>
                                </view>
                            </view>

                            <view class="data-content">
                                <view class="data-content-inner">
                                <!-- Users 表 -->
                                <template v-if="currentTable === 'User'">
                                    <view v-if="getFieldImages('User', 'avatar', item.avatar).length" class="data-row device-image-row">
                                        <text class="data-label">头像:</text>
                                        <image class="device-image-thumb" :src="resolveTrashBinImage(getFieldImages('User', 'avatar', item.avatar)[0])" mode="aspectFill" @click.stop="previewDeviceImage(getFieldImages('User', 'avatar', item.avatar)[0])" />
                                    </view>
                                    <view class="data-row">
                                        <text class="data-label">用户:</text>
                                        <rich-text class="data-value highlight"
                                            :nodes="highlightText(item.username)"></rich-text>
                                    </view>
                                    <view v-if="item.phone" class="data-row">
                                        <text class="data-label">手机号:</text>
                                        <text class="data-value" selectable>{{ item.phone }}</text>
                                    </view>
                                    <view class="data-row">
                                        <text class="data-label">积分:</text>
                                        <text class="data-value" :style="{ color: isDark ? '#ffff80' : '#927000', fontWeight: 'bold' }">{{
                                            item.points || 0 }}</text>
                                    </view>
                                </template>

                                <!-- Device 表 -->
                                <template v-if="currentTable === 'Device'">
                                    <view class="data-row">
                                        <text class="data-label">名称:</text>
                                        <rich-text class="data-value highlight"
                                            :nodes="highlightText(item.name)"></rich-text>
                                    </view>
                                    <view class="data-row">
                                        <text class="data-label">描述:</text>
                                        <rich-text class="data-value"
                                            :nodes="highlightText(item.describe || '')"></rich-text>
                                    </view>
                                    <view class="data-row">
                                        <text class="data-label">类型:</text>
                                        <text class="data-value">{{ getBinTypeLabel(item.type) }}</text>
                                    </view>
                                    <view class="data-row">
                                        <text class="data-label">状态:</text>
                                        <text class="data-value"
                                            :class="item.status === 'online' ? 'success' : 'error'">{{ item.status
                                            }}</text>
                                    </view>
                                    <view v-if="item.imagePath" class="data-row device-image-row">
                                        <text class="data-label">图片:</text>
                                        <image class="device-image-thumb" :src="resolveTrashBinImage(getFieldImages('Device', 'imagePath', item.imagePath)[0])" mode="aspectFill" @click="previewDeviceImage(getFieldImages('Device', 'imagePath', item.imagePath)[0])" />
                                        <text class="device-image-action" @click="previewDeviceImage(getFieldImages('Device', 'imagePath', item.imagePath)[0])">预览已存图片</text>
                                    </view>
                                    <view v-else class="data-row">
                                        <text class="data-label">图片:</text><text class="data-value">暂无图片</text>
                                    </view>
                                </template>

                                <!-- UserDevice 表 -->
                                <template v-if="currentTable === 'UserDevice'">
                                    <view class="data-row">
                                        <text class="data-label">用户:</text>
                                        <rich-text class="data-value highlight"
                                            :nodes="highlightText(`${item.username || '未知'} (ID: ${item.userId})`)"></rich-text>
                                    </view>
                                    <view class="data-row">
                                        <text class="data-label">设备:</text>
                                        <rich-text class="data-value highlight"
                                            :nodes="highlightText(`${item.deviceName || '未知设备'} (ID: ${item.deviceId})`)"></rich-text>
                                    </view>
                                    <view class="data-row">
                                        <text class="data-label">描述:</text>
                                        <rich-text class="data-value"
                                            :nodes="highlightText(item.deviceDescribe || '')"></rich-text>
                                    </view>
                                    <view class="data-row">
                                        <text class="data-label">连接时间:</text>
                                        <text class="data-value">{{ formatTime(item.connectedAt) }}</text>
                                    </view>
                                </template>

                                <!-- History 表 -->
                                <template v-if="currentTable === 'History'">
                                    <view class="data-row">
                                        <text class="data-label">用户:</text>
                                        <rich-text class="data-value highlight"
                                            :nodes="highlightText(`${item.username || '未知'} (用户ID: ${item.userId})`)"></rich-text>
                                    </view>
                                    <view class="data-row">
                                        <text class="data-label">分类:</text>
                                        <rich-text class="data-value"
                                            :nodes="highlightText(item.category || '')"></rich-text>
                                    </view>
                                    <view class="data-row">
                                        <text class="data-label">来源:</text>
                                        <text class="data-value">{{ sourceLabels[item.source] || item.source }}</text>
                                    </view>
                                    <view class="data-row">
                                        <text class="data-label">时间:</text>
                                        <text class="data-value">{{ formatTime(item.createdAt) }}</text>
                                    </view>
                                </template>

                                <!-- Messages 表 -->
                                <template v-if="currentTable === 'Message'">
                                    <view class="data-row">
                                        <text class="data-label">发送者:</text>
                                        <rich-text class="data-value highlight"
                                            :nodes="highlightText(`${item.senderName || '未知'} (${item.senderId})`)"></rich-text>
                                    </view>
                                    <view class="data-row">
                                        <text class="data-label">接收者:</text>
                                        <rich-text class="data-value highlight"
                                            :nodes="highlightText(`${item.receiverName || '未知'} (${item.receiverId})`)"></rich-text>
                                    </view>
                                    <view class="data-row">
                                        <text class="data-label">类型:</text>
                                        <text class="data-value">{{ messageTypeLabels[item.type] || item.type }}</text>
                                    </view>
                                    <view class="data-row">
                                        <text class="data-label">内容:</text>
                                        <view v-if="getFieldImages('Message', 'content', item.content, item.type).length" class="admin-image-list">
                                            <image v-for="(src, index) in getFieldImages('Message', 'content', item.content, item.type)" :key="index" class="device-image-thumb" :src="resolveTrashBinImage(src)" mode="aspectFill" @click.stop="previewDeviceImage(src)" />
                                        </view>
                                        <AdminMessageAttachment v-else-if="['voice', 'video', 'file'].includes(item.type)" :type="item.type" :content="item.content" />
                                        <rich-text v-else class="data-value"
                                            :nodes="highlightText((item.content || '').substring(0, 100))"></rich-text>
                                    </view>
                                    <view v-if="item.refId" class="data-row">
                                        <text class="data-label">引用消息ID:</text>
                                        <text class="data-value">{{ item.refId}}</text>
                                    </view>
                                    <view class="data-row">
                                        <text class="data-label">状态:</text>
                                        <text class="data-value">
                                            <text v-if="item.isRead" :style="{ color: isDark ? '#40e0ff' : '#087f67' }">已读</text>
                                            <text v-else style="color: #999;">未读</text>
                                            <text v-if="item.isWithdraw" style="color: #f44; margin-left: 10rpx;">已撤回</text>
                                        </text>
                                    </view>
                                    <view class="data-row">
                                        <text class="data-label">时间:</text>
                                        <text class="data-value">{{ formatTime(item.sendTime) }}</text>
                                    </view>
                                </template>

                                <!-- Chat 表 -->
                                <template v-if="currentTable === 'Chat'">
                                    <view class="data-row">
                                        <text class="data-label">用户:</text>
                                        <rich-text class="data-value highlight"
                                            :nodes="highlightText(`${item.userName || '未知'} (${item.userId})`)"></rich-text>
                                    </view>
                                    <view class="data-row">
                                        <text class="data-label">对方:</text>
                                        <rich-text class="data-value highlight"
                                            :nodes="highlightText(`${item.otherName || '未知'} (${item.otherId})`)"></rich-text>
                                    </view>
                                    <view class="data-row">
                                        <text class="data-label">关系:</text>
                                        <text class="data-value">{{ chatRelationshipLabels[item.relationship] || item.relationship }}</text>
                                    </view>
                                    <view class="data-row">
                                        <text class="data-label">备注:</text>
                                        <rich-text class="data-value"
                                            :nodes="highlightText(item.note || '无')"></rich-text>
                                    </view>
                                    <view class="data-row">
                                        <text class="data-label">状态:</text>
                                        <text class="data-value">
                                            <text v-if="item.mute" style="color: #f44;">勿扰</text>
                                            <text v-if="item.top" :style="{ color: isDark ? '#ffd700' : '#927000', marginLeft: '10rpx' }">置顶</text>
                                            <text v-if="!item.mute && !item.top" style="color: #999;">正常</text>
                                        </text>
                                    </view>
                                    <view class="data-row">
                                        <text class="data-label">最新消息ID:</text>
                                        <text class="data-value">{{ item.latestContentId || '-' }}</text>
                                    </view>
                                </template>
                                <template v-if="!isSpecialTable(currentTable)">
                                    <view v-if="currentTable === 'GroupMessage' && ['voice', 'video', 'file'].includes(item.type)" class="data-row"><text class="data-label">附件:</text><AdminMessageAttachment :type="item.type" :content="item.content" /></view>
                                    <view class="data-row" v-for="field in getGenericImageFields(item)" :key="'image-' + field.key">
                                        <text class="data-label">{{ field.label }}:</text>
                                        <view class="admin-image-list">
                                            <image v-for="(src, index) in field.images" :key="index" class="device-image-thumb" :src="resolveTrashBinImage(src)" mode="aspectFill" @click.stop="previewDeviceImage(src)" />
                                        </view>
                                    </view>
                                    <view class="data-row" v-for="field in getGenericPreviewFields(item)"
                                        :key="field.key">
                                        <text class="data-label">{{ field.label }}:</text>
                                        <rich-text v-if="!(currentTable === 'GroupMessage' && field.key === 'content' && ['voice', 'video', 'file'].includes(item.type))" class="data-value"
                                            :nodes="highlightText(String(field.value ?? '-'))"></rich-text>
                                    </view>
                                </template>
                                </view>
                            </view>

                            <!-- 操作按钮 -->
                            <view class="data-item-actions" v-if="canEditCurrentTable() || !isSpecialTable(currentTable)"
                                :class="{ vertical: actionsVertical[index] }">
                                <view v-if="currentTable === 'User'" class="item-action-btn graph" @click.stop="openUserGraph(item)">
                                    <ManifestIcon id="relationship_link_table" :scale="1.5" />
                                </view>
                                <view v-if="currentTable === 'BookingOrder'" class="item-action-btn graph" @click.stop="openBookingInsights(item)"><text>关联</text></view>
                                <view v-if="!canEditCurrentTable() && !isSpecialTable(currentTable)" class="item-action-btn detail"
                                    @click.stop="recordDetail = item"><text>查看</text></view>
                                <view v-if="canEditCurrentTable()" class="item-action-btn edit" @click.stop="handleEdit(item)">
                                    <ManifestIcon id="post_edit" :scale="1.5" />
                                </view>
                                <view v-if="canEditCurrentTable()" class="item-action-btn delete" @click.stop="handleDelete(item)">
                                    <ManifestIcon id="delete" :scale="1.5" />
                                </view>
                            </view>
                        </view>

                        <view v-else class="no-data">
                            <text class="no-data-text">暂无数据</text>
                        </view>
                    </view>

                    <!-- 分页器 -->
                    <view v-if="totalCount > 0" class="pagination">
                        <view class="pagination-main">
                            <view class="pagination-left">
                                <picker mode="selector" :range="pageSizeOptions" :value="pageSizeOptions.indexOf(pageSize)"
                                    @change="handlePageSizeChange">
                                    <view class="page-size-picker">
                                        <text>每页{{ pageSize }}条</text>
                                        <ManifestIcon id="chevron_down" :scale="1.6" />
                                    </view>
                                </picker>
                            </view>

                            <view v-if="totalPages > 1" class="page-btn pagination-step"
                                :class="{ disabled: currentPage === 1 }" @click="handlePrevPage">
                                <ManifestIcon id="chevron_left" :scale="1" />
                            </view>

                            <view class="pagination-center">
                                <text class="page-text">{{ currentPage }}/{{ totalPages }}</text>
                                <text class="total-text">共{{ totalCount }}条</text>
                            </view>

                            <view v-if="totalPages > 1" class="page-btn pagination-step"
                                :class="{ disabled: currentPage === totalPages }" @click="handleNextPage">
                                <ManifestIcon id="chevron_right" :scale="1" />
                            </view>

                            <view v-if="totalPages > 1" class="page-jump">
                                <input v-model="pageJumpInput" class="page-jump-input" type="number" placeholder="页码"
                                    @confirm="handleGoToPage" />
                                <text class="page-jump-label">页</text>
                                <view class="page-jump-btn" @click="handleGoToPage">跳转</view>
                            </view>
                        </view>
                    </view>
                </view>

                <!-- 底部提示 -->
                <view class="footer-tip">
                    <ManifestIcon class="tip-icon" id="help" />
                    <text class="tip-text">最后更新：{{ formatTime(lastUpdateTime) }}</text>
                </view>

            </view>
        </scroll-view>

        <AdminRecordInsights v-if="insight" v-show="!insight.hidden" :key="insight.kind + ':' + insight.id"
            :kind="insight.kind" :id="insight.id" :tables="tables" :user-data="insight.userData" :dark="isDark"
            @close="insight = null" @evidence="openInsightEvidence" @user-records="openInsightRole" />

        <!-- 完整记录详情：直接使用本页已加载的数据，不额外请求后端。 -->
        <view v-if="recordDetail" class="modal-overlay" @click="recordDetail = null">
            <view class="modal-container" @click.stop>
                <view class="modal-header">
                    <text class="modal-title">{{ getCurrentTableLabel() }}详情</text>
                    <view class="modal-close" @click="recordDetail = null"><ManifestIcon id="close" /></view>
                </view>
                <scroll-view class="modal-body" scroll-y>
                    <view v-for="field in getRecordDetailFields(recordDetail)" :key="field.key" class="record-detail-field">
                        <text class="form-label">{{ field.label }}</text>
                        <view v-if="field.images.length" class="admin-image-list">
                            <image v-for="(src, index) in field.images" :key="index" class="device-image-thumb" :src="resolveTrashBinImage(src)" mode="aspectFill" @click.stop="previewDeviceImage(src)" />
                        </view>
                        <text v-else class="record-detail-value" selectable>{{ field.value }}</text>
                    </view>
                </scroll-view>
                <view class="modal-footer">
                    <view class="modal-btn cancel" @click="recordDetail = null"><text>关闭</text></view>
                    <view v-if="canEditCurrentTable()" class="modal-btn confirm" @click="editDetailRecord"><text>编辑</text></view>
                </view>
            </view>
        </view>

        <!-- 编辑/新增弹窗 -->
        <view class="modal-overlay" v-if="showEditModal" @click="closeEditModal">
            <view class="modal-container" @click.stop>
                <view class="modal-header">
                    <text class="modal-title">{{ editMode === 'add' ? '新增' : '编辑' }}{{ getCurrentTableLabel() }}</text>
                    <view class="modal-close" @click="closeEditModal">
                        <ManifestIcon id="close" />
                    </view>
                </view>

                <scroll-view class="modal-body" scroll-y>
                    <!-- Users 表单 -->
                    <template v-if="currentTable === 'User'">
                        <view class="form-item">
                            <text class="form-label">用户名 *</text>
                            <input class="form-input" v-model="editForm.username" placeholder="请输入用户名" />
                        </view>
                        <view class="form-item" v-if="editMode === 'add'">
                            <text class="form-label">密码 *</text>
                            <input class="form-input" v-model="editForm.password" type="password" placeholder="请输入密码" />
                        </view>
                        <view class="form-item" v-else>
                            <text class="form-label">新密码（不填则不修改）</text>
                            <input class="form-input" v-model="editForm.password" type="password"
                                placeholder="请输入新密码" />
                        </view>
                        <view v-for="field in userProfileFields" :key="field.key" class="form-item">
                            <text class="form-label">{{ field.label }}</text>
                            <input class="form-input" v-model="editForm[field.key]" :placeholder="'请输入' + field.label" />
                        </view>
                        <view class="form-item">
                            <text class="form-label">头像</text>
                            <TrashBinImageEditor v-model="editForm.avatar" :resolve-source="resolveAdminImageSource" :disabled="avatarImageProcessing" @processing="avatarImageProcessing = $event" />
                            <input v-if="!isImageData(editForm.avatar)" class="form-input" v-model="editForm.avatar" placeholder="或输入头像URL" />
                        </view>
                        <view class="form-item">
                            <text class="form-label">积分</text>
                            <input class="form-input" v-model="editForm.points" type="number" placeholder="请输入积分" />
                        </view>

                        <!-- 编辑模式：显示时间信息 -->
                        <view v-if="editMode === 'edit'" class="time-info-section">
                            <view class="time-info-item">
                                <text class="time-label">创建时间:</text>
                                <text class="time-value">{{ formatFullTime(editForm.createdAt) }}</text>
                            </view>
                            <view class="time-info-item">
                                <text class="time-label">更新时间:</text>
                                <text class="time-value">{{ formatFullTime(editForm.updatedAt) }}</text>
                            </view>
                        </view>
                    </template>

                    <!-- Device 表单 -->
                    <template v-if="currentTable === 'Device'">
                        <view class="form-item">
                            <text class="form-label">设备名称 *</text>
                            <input class="form-input" v-model="editForm.name" placeholder="请输入设备名称" />
                        </view>
                        <view class="form-item">
                            <text class="form-label">描述</text>
                            <input class="form-input" v-model="editForm.describe" placeholder="请输入描述" />
                        </view>
                        <view class="form-item">
                            <text class="form-label">类型 *</text>
                            <picker mode="selector" :range="Object.values(binTypeLabels)" @change="onBinTypeChange">
                                <view class="picker-view">{{ getBinTypeLabel(editForm.type) || '请选择类型' }}</view>
                            </picker>
                        </view>
                        <view class="form-item">
                            <text class="form-label">图片</text>
                            <TrashBinImageEditor v-model="editForm.imagePath" prefer-app-webp :resolve-source="resolveAdminImageSource" :disabled="deviceImageProcessing" @processing="deviceImageProcessing = $event" />
                        </view>
                        <view class="form-item">
                            <text class="form-label">经度</text>
                            <input class="form-input" v-model="editForm.longitude" type="digit" placeholder="请输入经度" />
                        </view>
                        <view class="form-item">
                            <text class="form-label">纬度</text>
                            <input class="form-input" v-model="editForm.latitude" type="digit" placeholder="请输入纬度" />
                        </view>
                        <view class="form-item checkbox-item">
                            <text class="form-label">审核通过</text>
                            <switch :checked="editForm.review" @change="editForm.review = $event.detail.value"
                                color="#40e0ff" />
                        </view>
                        <view class="form-item">
                            <text class="form-label">状态</text>
                            <picker mode="selector" :range="['online', 'offline']" @change="onStatusChange">
                                <view class="picker-view">{{ editForm.status || '请选择状态' }}</view>
                            </picker>
                        </view>

                        <!-- 编辑模式：显示时间信息 -->
                        <view v-if="editMode === 'edit'" class="time-info-section">
                            <view class="time-info-item">
                                <text class="time-label">创建时间:</text>
                                <text class="time-value">{{ formatFullTime(editForm.createdAt) }}</text>
                            </view>
                            <view class="time-info-item">
                                <text class="time-label">最后在线:</text>
                                <text class="time-value">{{ formatFullTime(editForm.last_online_at) }}</text>
                            </view>
                        </view>
                    </template>

                    <!-- UserDevice 表单 -->
                    <template v-if="currentTable === 'UserDevice'">
                        <view class="form-item">
                            <text class="form-label">用户ID *</text>
                            <input class="form-input" v-model="editForm.userId" :disabled="editMode === 'edit'" type="number" placeholder="请输入用户ID" />
                        </view>
                        <view class="form-item">
                            <text class="form-label">设备 ID *</text>
                            <input class="form-input" v-model="editForm.deviceId" :disabled="editMode === 'edit'" type="number" placeholder="请输入设备ID" />
                        </view>

                        <!-- 编辑模式：显示时间信息 -->
                        <view v-if="editMode === 'edit'" class="time-info-section">
                            <view class="time-info-item">
                                <text class="time-label">连接时间:</text>
                                <text class="time-value">{{ formatFullTime(editForm.connectedAt) }}</text>
                            </view>
                            <view class="time-info-item">
                                <text class="time-label">最后活跃:</text>
                                <text class="time-value">{{ formatFullTime(editForm.lastActiveAt) }}</text>
                            </view>
                        </view>
                    </template>

                    <!-- History 表单 -->
                    <template v-if="currentTable === 'History'">
                        <view class="form-item">
                            <text class="form-label">用户ID *</text>
                            <input class="form-input" v-model="editForm.userId" type="number" placeholder="请输入用户ID" />
                        </view>
                        <view class="form-item">
                            <text class="form-label">垃圾类别 *</text>
                            <picker mode="selector" :range="categories" @change="onCategoryChange">
                                <view class="picker-view">{{ editForm.category || '请选择垃圾类别' }}</view>
                            </picker>
                        </view>

                        <view v-if="historyImageLoading" class="form-tip">记录详情加载中…</view>
                        <view v-else-if="historyDetailLoadFailed" class="form-tip">图片和识别结果加载失败，可关闭后重试；保存其他字段不会覆盖这些内容</view>
                        <template v-else>
                            <view class="form-item">
                                <text class="form-label">识别图片</text>
                                <TrashBinImageEditor v-model="editForm.imageUrl" :disabled="historyImageProcessing" @processing="historyImageProcessing = $event" />
                            </view>
                            <view class="form-item">
                                <text class="form-label">变废为宝图片</text>
                                <TrashBinImageEditor v-model="editForm.upcyclingImage" :disabled="historyUpcyclingProcessing" @processing="historyUpcyclingProcessing = $event" />
                            </view>
                            <view class="form-item">
                                <text class="form-label">识别结果（JSON）</text>
                                <textarea class="form-textarea" :maxlength="-1" v-model="editForm.resultDetail" placeholder="请输入JSON格式的识别结果" />
                            </view>
                        </template>
                        <view class="form-item">
                            <text class="form-label">用户已删除</text>
                            <switch :checked="!!editForm.userDeleted" @change="onHistoryDeletedChange" />
                        </view>
                        <view v-if="editForm.userDeleted" class="form-item">
                            <text class="form-label">删除时间</text>
                            <input class="form-input" v-model="editForm.userDeletedAt" placeholder="ISO时间，例如 2026-01-01T00:00:00Z" />
                        </view>

                        <view class="form-item">
                            <text class="form-label">识别置信度</text>
                            <input class="form-input" v-model="editForm.confidence" type="digit" placeholder="0-1" />
                        </view>
                        <view class="form-item">
                            <text class="form-label">来源</text>
                            <picker mode="selector" :range="Object.values(sourceLabels)" @change="onSourceChange">
                                <view class="picker-view">{{ sourceLabels[editForm.source] || '请选择来源' }}</view>
                            </picker>
                        </view>

                        <!-- 编辑模式：显示时间信息 -->
                        <view v-if="editMode === 'edit'" class="time-info-section">
                            <view class="time-info-item">
                                <text class="time-label">创建时间:</text>
                                <text class="time-value">{{ formatFullTime(editForm.createdAt) }}</text>
                            </view>
                        </view>
                    </template>

                    <!-- Messages 表单 -->
                    <template v-if="currentTable === 'Message'">
                        <view class="form-item">
                            <text class="form-label">发送者ID *</text>
                            <input class="form-input" v-model="editForm.senderId" type="number" placeholder="请输入发送者ID" />
                        </view>
                        <view class="form-item">
                            <text class="form-label">接收者ID *</text>
                            <input class="form-input" v-model="editForm.receiverId" type="number" placeholder="请输入接收者ID" />
                        </view>
                        <view class="form-item">
                            <text class="form-label">消息类型 *</text>
                            <picker mode="selector" :range="Object.values(messageTypeLabels)" @change="onMessageTypeChange">
                                <view class="picker-view">{{ messageTypeLabels[editForm.type] || '请选择消息类型' }}</view>
                            </picker>
                        </view>
                        <view class="form-item">
                            <text class="form-label">消息内容</text>
                            <AdminMessageAttachment v-if="['voice', 'video', 'file'].includes(editForm.type)" :type="editForm.type" :content="editForm.content" />
                            <view v-if="getFieldImages('Message', 'content', editForm.content, editForm.type).length" class="admin-image-list">
                                <image v-for="(src, index) in getFieldImages('Message', 'content', editForm.content, editForm.type)" :key="index" class="device-image-thumb" :src="resolveTrashBinImage(src)" mode="aspectFill" @click.stop="previewDeviceImage(src)" />
                            </view>
                            <view v-if="getFieldImages('Message', 'content', editForm.content, editForm.type).length" class="image-raw-toggle" @click="toggleImageRaw('content')">{{ imageRawFields.content ? '收起原始数据' : '编辑原始数据' }}</view>
                            <textarea v-if="!getFieldImages('Message', 'content', editForm.content, editForm.type).length || imageRawFields.content" class="form-textarea" :maxlength="-1" v-model="editForm.content" placeholder="请输入消息内容（JSON格式）" />
                        </view>
                        <view class="form-item">
                            <text class="form-label">引用消息ID</text>
                            <input class="form-input" v-model="editForm.refId" type="number" placeholder="请输入引用消息ID（可选）" />
                        </view>
                        <view class="form-item checkbox-item">
                            <text class="form-label">已读</text>
                            <switch :checked="editForm.isRead" @change="editForm.isRead = $event.detail.value"
                                color="#40e0ff" />
                        </view>
                        <view class="form-item checkbox-item">
                            <text class="form-label">已撤回</text>
                            <switch :checked="editForm.isWithdraw" @change="editForm.isWithdraw = $event.detail.value"
                                color="#40e0ff" />
                        </view>
                        <view class="form-item checkbox-item">
                            <text class="form-label">发送者已删除</text>
                            <switch :checked="editForm.isDeletedBySender" @change="editForm.isDeletedBySender = $event.detail.value"
                                color="#40e0ff" />
                        </view>
                        <view class="form-item checkbox-item">
                            <text class="form-label">接收者已删除</text>
                            <switch :checked="editForm.isDeletedByReceiver" @change="editForm.isDeletedByReceiver = $event.detail.value"
                                color="#40e0ff" />
                        </view>

                        <!-- 编辑模式：显示时间信息 -->
                        <view v-if="editMode === 'edit'" class="time-info-section">
                            <view class="time-info-item">
                                <text class="time-label">发送时间:</text>
                                <text class="time-value">{{ formatFullTime(editForm.sendTime) }}</text>
                            </view>
                        </view>
                    </template>

                    <!-- Chat 表单 -->
                    <template v-if="currentTable === 'Chat'">
                        <view class="form-item">
                            <text class="form-label">用户ID *</text>
                            <input class="form-input" v-model="editForm.userId" :disabled="editMode === 'edit'" type="number" placeholder="请输入用户ID" />
                        </view>
                        <view class="form-item">
                            <text class="form-label">另一方用户ID *</text>
                            <input class="form-input" v-model="editForm.otherId" :disabled="editMode === 'edit'" type="number" placeholder="请输入另一方用户ID" />
                        </view>
                        <view class="form-item">
                            <text class="form-label">关系类型</text>
                            <picker mode="selector" :range="Object.values(chatRelationshipLabels)" @change="onChatRelationshipChange">
                                <view class="picker-view">{{ chatRelationshipLabels[editForm.relationship] || '请选择关系类型' }}</view>
                            </picker>
                        </view>
                        <view class="form-item">
                            <text class="form-label">备注（最多40字）</text>
                            <input class="form-input" v-model="editForm.note" placeholder="请输入备注" maxlength="40" />
                        </view>
                        <view class="form-item checkbox-item">
                            <text class="form-label">免打扰</text>
                            <switch :checked="editForm.mute" @change="editForm.mute = $event.detail.value"
                                color="#40e0ff" />
                        </view>
                        <view class="form-item checkbox-item">
                            <text class="form-label">置顶</text>
                            <switch :checked="editForm.top" @change="editForm.top = $event.detail.value"
                                color="#40e0ff" />
                        </view>
                        <view class="form-item">
                            <text class="form-label">最新消息ID</text>
                            <input class="form-input" v-model="editForm.latestContentId" type="number" placeholder="请输入最新消息ID" />
                        </view>
                    </template>

                    <view v-if="currentTable === 'UserIdentity' && editMode === 'edit'" class="form-item">
                        <text class="form-label">认证资料</text>
                        <view v-if="!identityEvidence" class="image-raw-toggle" @click="loadIdentityEvidence">{{ identityEvidenceLoading ? '正在读取…' : '读取认证资料' }}</view>
                        <template v-else>
                            <text class="form-label">真实姓名</text>
                            <input class="form-input" v-model="identityEvidence.name" placeholder="请输入真实姓名" />
                            <text class="form-label">身份证号码</text>
                            <input class="form-input" v-model="identityEvidence.number" placeholder="请输入身份证号码" />
                            <text class="form-label">认证照片</text>
                            <TrashBinImageEditor v-model="identityEvidence.photo" :disabled="identityEvidenceProcessing || identityEvidenceSaving" @processing="identityEvidenceProcessing = $event" />
                            <view class="image-raw-toggle" @click="saveIdentityEvidence">{{ identityEvidenceSaving ? '保存中…' : '保存认证资料' }}</view>
                            <view class="form-tip">修改姓名或证件号会同步更新密文及关联信息；照片不可删除，可替换。</view>
                        </template>
                    </view>
                    <!-- 通用表单 -->
                    <template v-if="!isSpecialTable(currentTable)">
                        <view v-if="getGenericEditFields().length">
                            <view class="form-item" v-for="field in getGenericEditFields()" :key="field.key">
                                <text class="form-label">
                                    {{ field.label }}
                                    <text v-if="field.required" class="required-mark">*</text>
                                </text>
                                <AdminMessageAttachment v-if="currentTable === 'GroupMessage' && field.key === 'content' && ['voice', 'video', 'file'].includes(editForm.type)" :type="editForm.type" :content="editForm.content" />

                                <view v-if="getFieldImages(currentTable, field.key, editForm[field.key], editForm.type).length" class="admin-image-field">
                                    <view class="admin-image-list">
                                        <image v-for="(src, index) in getFieldImages(currentTable, field.key, editForm[field.key], editForm.type)" :key="index" class="device-image-thumb" :src="resolveTrashBinImage(src)" mode="aspectFill" @click.stop="previewDeviceImage(src)" />
                                    </view>
                                    <view v-if="!field.locked" class="image-raw-toggle" @click="toggleImageRaw(field.key)">{{ imageRawFields[field.key] ? '收起原始数据' : '编辑原始数据' }}</view>
                                </view>
                                <template v-if="!getFieldImages(currentTable, field.key, editForm[field.key], editForm.type).length || imageRawFields[field.key]">
                                <switch
                                    v-if="field.editor === 'switch'"
                                    :checked="!!editForm[field.key]"
                                    :disabled="field.locked"
                                    @change="onGenericBooleanChange(field, $event)"
                                    color="#40e0ff"
                                />

                                <picker
                                    v-else-if="field.editor === 'select'"
                                    mode="selector"
                                    :range="field.options"
                                    :range-key="'label'"
                                    :disabled="field.locked"
                                    @change="onGenericEnumChange(field, $event)"
                                >
                                    <view class="picker-view">
                                        {{ getGenericDisplayValue(field) }}
                                    </view>
                                </picker>

                                <textarea
                                    v-else-if="field.editor === 'textarea'"
                                    class="form-textarea"
                                    :maxlength="-1"
                                    v-model="editForm[field.key]"
                                    :placeholder="field.placeholder"
                                    :disabled="field.locked"
                                ></textarea>

                                <input
                                    v-else
                                    class="form-input"
                                    :maxlength="-1"
                                    v-model="editForm[field.key]"
                                    :type="field.inputType"
                                    :password="!!field.writeOnly"
                                    :placeholder="field.placeholder"
                                    :disabled="field.locked"
                                />

                                </template>
                                <view v-if="field.help" class="form-tip">
                                    <ManifestIcon class="tip-icon" id="help" />
                                    <text class="tip-text">{{ field.help }}</text>
                                </view>
                            </view>
                        </view>
                        <view v-else class="form-item">
                            <view class="form-tip">
                                <ManifestIcon class="tip-icon" id="help" />
                                <text class="tip-text">当前表字段结构暂不可用，请刷新后重试。</text>
                            </view>
                        </view>
                    </template>
                </scroll-view>

                <view class="modal-footer">
                    <view class="modal-btn cancel" @click="closeEditModal">
                        <text>取消</text>
                    </view>
                    <view class="modal-btn confirm" :class="{ disabled: imageProcessing || historyImageLoading }" @click="handleSave">
                        <text>{{ imageProcessing ? '图片处理中…' : historyImageLoading ? '详情加载中…' : '保存' }}</text>
                    </view>
                </view>
            </view>
        </view>
        <view v-if="showBulkEditModal" class="modal-overlay" @click="closeBulkEdit">
            <view class="bulk-edit-modal" @click.stop>
                <view class="modal-header">
                    <text class="modal-title">批量编辑（{{ selectedRecordKeys.length }}条）</text>
                    <view class="modal-close" @click="closeBulkEdit"><ManifestIcon id="close" /></view>
                </view>
                <view class="bulk-edit-content">
                    <text class="form-label">修改字段</text>
                    <picker mode="selector" :range="bulkEditFieldLabels" :value="bulkEditFieldIndex"
                        @change="onBulkEditFieldChange">
                        <view class="picker-view">{{ selectedBulkField?.label || '请选择字段' }}</view>
                    </picker>

                    <view v-if="selectedBulkField" class="bulk-edit-value">
                        <text class="form-label">统一设置为</text>
                        <picker v-if="selectedBulkField.editor === 'select'" mode="selector"
                            :range="selectedBulkField.options" range-key="label" :value="bulkEditOptionIndex"
                            @change="onBulkEditValueChange">
                            <view class="picker-view">{{ selectedBulkField.options[bulkEditOptionIndex]?.label || '请选择' }}</view>
                        </picker>
                        <view v-else-if="selectedBulkField.editor === 'switch'" class="bulk-edit-switch">
                            <text>{{ bulkEditBoolean ? '是' : '否' }}</text>
                            <switch :checked="bulkEditBoolean" @change="bulkEditBoolean = !!$event.detail.value" color="#40e0ff" />
                        </view>
                        <textarea v-else-if="selectedBulkField.editor === 'textarea'" class="form-input" v-model="bulkEditValue" :placeholder="selectedBulkField.placeholder || '请输入要设置的值'" />
                        <input v-else class="form-input" v-model="bulkEditValue" :type="selectedBulkField.inputType || 'text'"
                            :placeholder="`请输入${selectedBulkField.label}`" />
                    </view>
                    <view class="form-tip">所选记录的该字段将统一修改为相同值。</view>
                </view>
                <view class="modal-footer">
                    <view class="modal-btn cancel" @click="closeBulkEdit"><text>取消</text></view>
                    <view class="modal-btn confirm" @click="confirmBulkEdit"><text>应用到所选记录</text></view>
                </view>
            </view>
        </view>
        <AdminUserCostSummary v-if="showCostSummary" :dark="isDark" @close="showCostSummary = false" />
    </view>
    <view v-else>
        <div style="color:blue;font-size:36px;font-weight: bold;">404</div>
        <div>Page Not Found</div>
    </view>
</template>

<script setup>
import { ref, computed, watch, onMounted, onUnmounted, getCurrentInstance, nextTick } from 'vue'
import { onShow, onHide, onUnload, onBackPress } from '@dcloudio/uni-app'
import { applyStoredTheme, bindThemeStorageSync } from '@/utils/theme'
import AppConfirmDialog from '@/components/AppConfirmDialog.vue'
import { showAppModal } from '@/utils/app-confirm-dialog.js'
// #ifdef APP-PLUS
import { appOfflineSession } from '@/utils/app-offline-session.js'
// #endif
import ManifestIcon from '@/components/ManifestIcon.vue'
import { shortFieldLabels } from '@/pages-admin/utils/field-labels'
import TrashBinImageEditor from '@/components/map/TrashBinImageEditor.vue'
import AdminDatabaseGrid from '@/pages-admin/components/AdminDatabaseGrid.vue'
import AdminMessageAttachment from '@/pages-admin/components/AdminMessageAttachment.vue'
import AdminDatabaseRelations from '@/pages-admin/components/AdminDatabaseRelations.vue'
import AdminRecordInsights from '@/pages-admin/components/AdminRecordInsights.vue'
import AdminUserCostSummary from '@/pages-admin/components/AdminUserCostSummary.vue'
import AdminReadonlySql from '@/pages-admin/components/AdminReadonlySql.vue'
import { parseTableSql, stripMirroredUpperFilters, projectListSql, updateTableSqlQuery } from './admin-sql-sync.mjs'
import { withUserCostTotal } from './user-cost-summary.mjs'
import { resolveTrashBinImage, previewTrashBinImage } from '@/utils/map/trash-bin-image'
import { baseUrl } from '@/api/settings'
import { adminImageSource } from './utils/admin-image-source.mjs'
import {
    getUsersList, createUser, updateUser, deleteUser,
    getDevicesList, createDevice, updateDevice, deleteDevice,
    getUserDevicesList, createUserDevice, updateUserDevice, deleteUserDevice,
    getHistoryList, createHistory, updateHistory, deleteHistory,
    getAdminHistoryImage,
    getMessagesList, createMessage, updateMessage, deleteMessage,
    getChatList, createChat, updateChat, deleteChat,
    getDatabaseStats,
    getGenericTableList, getGenericTableRecord, createGenericTableRecord, updateGenericTableRecord, deleteGenericTableRecord,
    getAdminIdentityEvidence, updateAdminIdentityEvidence, batchDatabaseRecords
} from '@/api/database'

const isDark = ref(false)
const showCostSummary = ref(false)
const sqlExpanded = ref(false)
const databaseDialect = ref('')
const showRelations = ref(false)
const relationMode = ref('structure')
const insight = ref(null)
const userPickerOrigin = ref(null), initialMessageField = ref('')
const relationUserId = ref(null), relationScrollTarget = ref(''), userDrill = ref(null)
const listSql = ref('')
const visibleSqlColumns = ref(null)
const availableSqlColumns = ref(null)
const sqlSelectAll = ref(false)
// Grid visibility includes calculated columns; native SQL projections exclude them.
const userCostVisibleColumns = ref(null)
const referenceKeyword = ref('')
const editorListSql = computed(() => projectListSql(listSql.value, visibleSqlColumns.value, sqlSelectAll.value))
function onVisibleColumnsChange({ table, columns, availableColumns }) {
    if (table === 'UserCost') {
        userCostVisibleColumns.value = columns.slice()
        columns = columns.filter(key => key !== 'totalCost')
        availableColumns = availableColumns.filter(key => key !== 'totalCost')
    }
    if (table === currentTable.value && !sqlResult.value && !directSqlPending.value) {
        visibleSqlColumns.value = columns
        availableSqlColumns.value = availableColumns
        if (columns.length !== availableColumns.length) sqlSelectAll.value = false
    }
}
const listSqlRevision = ref(0)
const sqlResult = ref(null)
const directSqlPending = ref(false)
const sqlPanel = ref(null)
const sqlGrid = ref(null)
let sqlRecordRequestId = 0
let nativeTableBeforeSql = ''
function beginDirectSql() {
    directSqlPending.value = true
    tableLoadRequestId++
    if (searchTimer.value) { clearTimeout(searchTimer.value); searchTimer.value = null }
    if (tableLoadingRequestId) { tableLoadingRequestId = 0; uni.hideLoading() }
}
function showSqlResult(result) {
    tableLoadRequestId++
    if (!sqlResult.value) nativeTableBeforeSql = currentTable.value
    // A custom result has no complete card record; keep it in the SQL grid.
    setDatabaseView('table')
    sqlRecordRequestId++
    sqlResult.value = result
    if (result.dialect) databaseDialect.value = result.dialect
    exitSelectionMode()
    if (!sqlCanTarget(currentTable.value)) {
        const candidates = tables.value.filter(table => sqlCanTarget(table.name))
        if (candidates.length === 1) currentTable.value = candidates[0].name
    }
}
function returnToTable({ restoreTable = true } = {}) {
    const hadSqlResult = !!sqlResult.value || directSqlPending.value
    sqlRecordRequestId++
    sqlPanel.value?.cancelPending()
    directSqlPending.value = false
    sqlResult.value = null
    if (restoreTable && nativeTableBeforeSql) currentTable.value = nativeTableBeforeSql
    nativeTableBeforeSql = ''
    exitSelectionMode()
    if (hadSqlResult) listSqlRevision.value++
}
async function editSqlRecord(item) {
    if (!sqlEditable.value) return
    const table = currentTable.value
    const requestId = ++sqlRecordRequestId
    try {
        uni.showLoading({ title: '加载记录…', mask: true })
        const response = await getGenericTableRecord(table, getGenericRecordKey(item, table))
        if (response?.code !== 0) throw new Error(response?.msg || '加载记录失败')
        if (requestId === sqlRecordRequestId && sqlResult.value && currentTable.value === table) handleEdit(response.data)
    } catch (error) { uni.showToast({ title: error?.msg || error?.message || '加载记录失败', icon: 'none' }) }
    finally { uni.hideLoading() }
}
async function refreshAfterMutation() {
    if (sqlResult.value) return sqlPanel.value?.rerunLast()
    return loadTableData()
}
function syncSqlToTable(sql, { cardsOnly = databaseView.value === 'card' } = {}) {
    if (currentTable.value && listSql.value && !sqlSelectAll.value && editorListSql.value.trim() === sql.trim()) {
        returnToTable()
        return true
    }
    let target = null, parsed = null
    for (const table of tables.value) {
        if (!table.sqlTableName) continue
        const result = parseTableSql(sql, { tableName: table.sqlTableName, schema: getGenericSchema(table.name),
            referenceSql: table.name === currentTable.value ? listSql.value : '', referenceKeyword: table.name === currentTable.value ? referenceKeyword.value : '', primaryKeys: table.primaryKeys || [],
            nativeColumns: cardsOnly ? undefined : table.name === currentTable.value ? availableSqlColumns.value || Object.keys(tableData.value[0] || {}).filter(key => !/(password|passwd|secret|token|salt|hash|credential|privatekey)/i.test(key)) : [] })
        if (result) { target = table; parsed = result; break }
    }
    if (!parsed) return false
    if (searchTimer.value) { clearTimeout(searchTimer.value); searchTimer.value = null }
    currentTable.value = target.name
    searchKeyword.value = parsed.keyword || ''
    startDate.value = ''
    endDate.value = ''
    selectionMode.value = false
    selectedRecordKeys.value = []
    recordDetail.value = null
    columnQueries.value = { ...columnQueries.value, [target.name]: { filters: parsed.filters, columnsJoin: parsed.columnsJoin, sortField: parsed.sortField, direction: parsed.direction } }
    syncUpperFiltersFromColumns()
    currentPage.value = parsed.page
    // Without LIMIT, start with the standard page size instead of reusing a previous SQL limit.
    pageSize.value = parsed.pageSize ?? 20
    if (!pageSizeOptions.includes(pageSize.value)) { pageSizeOptions.push(pageSize.value); pageSizeOptions.sort((a, b) => a - b) }
    const loading = loadTableData()
    const requestId = tableLoadRequestId
    loading.then(async success => {
        if (!success) return
        await nextTick()
        if (tableLoadRequestId === requestId && currentTable.value === target.name) {
            sqlSelectAll.value = parsed.selectAll
            visibleSqlColumns.value = parsed.columns
            if (databaseView.value === 'table') databaseGrid.value?.setColumns(parsed.columns)
        }
    })
    return true
}
const sqlGridColumns = computed(() => {
    const names = sqlResult.value?.columns || []
    const counts = new Map()
    names.forEach(name => counts.set(name, (counts.get(name) || 0) + 1))
    const used = new Set(names)
    return names.map((name, index) => {
        if (counts.get(name) === 1 && !['__proto__', 'constructor', 'prototype'].includes(name)) return { key: name, label: name }
        let key = `_sql_column_${index}`
        while (used.has(key)) key += '_'
        used.add(key)
        return { key, label: name }
    })
})
const sqlGridRows = computed(() => (sqlResult.value?.rows || []).map(values => {
    const row = Object.create(null)
    sqlGridColumns.value.forEach((column, index) => { row[column.key] = values[index] })
    return row
}))
const sqlDirectQuery = computed(() => {
    const sql = sqlResult.value?.sql
    if (!sql) return null
    for (const table of tables.value) {
        const options = { tableName: table.sqlTableName, schema: getGenericSchema(table.name), primaryKeys: table.primaryKeys || [] }
        const parsed = parseTableSql(sql, options)
        if (parsed) return { parsed, options, table: table.name }
    }
    return null
})
const sqlColumnQuery = computed(() => sqlDirectQuery.value?.parsed || { filters: [], sortField: '', direction: '' })
const sqlQueryFields = computed(() => {
    if (!sqlDirectQuery.value) return []
    return sqlDirectQuery.value.options.schema.filter(field => {
        const index = sqlGridColumns.value.findIndex(column => column.key === field.key)
        const source = sqlResult.value.sources?.[index]
        return index >= 0 && (!source || (source.model === sqlDirectQuery.value.table && source.field === field.key))
    })
})
function applySqlColumnQuery(query) {
    if (!sqlDirectQuery.value) return
    const sql = updateTableSqlQuery(sqlResult.value.sql, query, sqlDirectQuery.value.options)
    if (!sql) { uni.showToast({ title: '此条件暂不能转换为 SQL', icon: 'none' }); return }
    sqlPanel.value?.executeDirect(sql)
}
function sqlCanTarget(tableName) {
    if (!tableName || !sqlResult.value?.rows?.length) return false
    const meta = getTableMeta(tableName)
    if (!meta || meta.editable === false) return false
    const schemaKeys = getGenericSchema(tableName).filter(field => field.primaryKey).map(field => field.key)
    const primaryKeys = meta.primaryKeys?.length ? meta.primaryKeys : schemaKeys
    if (!primaryKeys.length) return false
    for (const key of primaryKeys) {
        const index = sqlGridColumns.value.findIndex(column => column.key === key)
        const source = sqlResult.value.sources?.[index]
        if (index < 0 || source?.model !== tableName || source.field !== key || sqlResult.value.truncatedColumns?.[index]) return false
    }
    const keys = sqlGridRows.value.map(row => primaryKeys.map(key => row[key]))
    return keys.every(parts => parts.every(value => value !== null && value !== undefined)) && new Set(keys.map(parts => JSON.stringify(parts))).size === keys.length
}
const sqlEditable = computed(() => canEditCurrentTable() && sqlCanTarget(currentTable.value))
const sqlEditableFields = computed(() => {
    if (!sqlEditable.value) return []
    return getInlineEditFields().filter(field => {
        const index = sqlGridColumns.value.findIndex(column => column.key === field.key)
        const source = sqlResult.value.sources?.[index]
        return index >= 0 && source?.model === currentTable.value && source.field === field.key && !sqlResult.value.truncatedColumns?.[index]
    })
})
let unbindThemeStorage = () => {}
function syncDatabaseTheme() { isDark.value = applyStoredTheme() === 'dark' }
function onDatabaseThemeStorage(event) { if (!event || event.key === 'app_theme') syncDatabaseTheme() }
onShow(syncDatabaseTheme)

const page = getCurrentInstance().proxy
const appConfirmDialog = ref(null)

// #ifdef APP-PLUS
onBackPress(event => {
    if (event.from === 'backbutton' && appConfirmDialog.value?.current) {
        appConfirmDialog.value.settle(false)
        return true
    }
})
// #endif
onHide(() => appConfirmDialog.value?.cancelAll())
onUnload(() => appConfirmDialog.value?.cancelAll())

// 响应式数据
const isRefreshing = ref(false)
const lastUpdateTime = ref(Date.now())
const currentTable = ref('User')
const showEditModal = ref(false)
const recordDetail = ref(null)
const editMode = ref('add') // 'add' 或 'edit'
const editForm = ref({})
const editInitialForm = ref({})
const identityEvidence = ref(null)
const identityEvidenceLoading = ref(false)
const identityEvidenceSaving = ref(false)
const identityEvidenceProcessing = ref(false)
let identityEvidenceOriginalPhoto = ''
let identityEvidenceRequestId = 0
async function loadIdentityEvidence() {
    if (identityEvidenceLoading.value) return
    const requestId = ++identityEvidenceRequestId, id = editForm.value.id
    identityEvidenceLoading.value = true
    try {
        const response = await getAdminIdentityEvidence(id)
        if (requestId !== identityEvidenceRequestId) return
        if (response?.code !== 0) throw new Error(response?.msg || '读取失败')
        if (!response.data) { uni.showToast({ title: '该记录没有认证资料', icon: 'none' }); return }
        identityEvidence.value = { ...response.data }
        identityEvidenceOriginalPhoto = response.data.photo
    } catch (error) {
        if (requestId === identityEvidenceRequestId) uni.showToast({ title: error?.message || '读取失败', icon: 'none' })
    } finally { if (requestId === identityEvidenceRequestId) identityEvidenceLoading.value = false }
}
async function saveIdentityEvidence() {
    if (identityEvidenceSaving.value || identityEvidenceProcessing.value || !identityEvidence.value) return
    if (!identityEvidence.value.photo) { uni.showToast({ title: '认证照片不可删除', icon: 'none' }); return }
    const requestId = identityEvidenceRequestId, id = editForm.value.id
    identityEvidenceSaving.value = true
    try {
        const { name, number, photo } = identityEvidence.value
        const response = await updateAdminIdentityEvidence(id, { name, number, ...(photo === identityEvidenceOriginalPhoto ? {} : { photo }) })
        if (requestId !== identityEvidenceRequestId) return
        if (response?.code !== 0) throw new Error(response?.msg || '保存失败')
        identityEvidenceOriginalPhoto = photo
        Object.assign(editForm.value, response.data)
        Object.assign(editInitialForm.value, response.data)
        uni.showToast({ title: '认证资料已保存', icon: 'success' })
    } catch (error) {
        if (requestId === identityEvidenceRequestId) uni.showToast({ title: error?.message || '保存失败', icon: 'none' })
    } finally { if (requestId === identityEvidenceRequestId) identityEvidenceSaving.value = false }
}

const imageRawFields = ref({})
function resolveAdminImageSource(value) { return adminImageSource(value, baseUrl) }
function toggleImageRaw(key) { imageRawFields.value = { ...imageRawFields.value, [key]: !imageRawFields.value[key] } }
const databaseImageFields = {
    User: ['avatar'], Device: ['imagePath'], BinReport: ['photo1Url', 'photo2Url', 'photo3Url'],
    AiChatMessage: ['imageData'], ChatGroup: ['avatar'], Community: ['coverImage'],
    ChallengeQuestion: ['imageUrl'], Prize: ['image'], ShopProduct: ['image'], Post: ['images'],
    Message: ['content'], GroupMessage: ['content']
}
function getFieldImages(table, key, value, messageType) {
    if (!databaseImageFields[table]?.includes(key) || value == null || value === '') return []
    if ((table === 'Message' || table === 'GroupMessage') && messageType !== 'image') return []
    let data = value
    if (typeof data === 'string' && /^[\s]*[\[{]/.test(data)) {
        try { data = JSON.parse(data) } catch { return [] }
    }
    const values = Array.isArray(data) ? data : [data]
    return values.map(item => {
        if (typeof item === 'string') return item
        if (item && typeof item === 'object') return item.path || item.url || item.imageUrl || item.src || item.image || item.objectKey || item.storageKey || ''
        return ''
    }).filter(item => typeof item === 'string' && item.trim())
      .map(item => adminImageSource(item, baseUrl, { message: table === 'Message' || table === 'GroupMessage' }))
}
function getGenericImageFields(item) {
    return (databaseImageFields[currentTable.value] || []).map(key => ({
        key, images: getFieldImages(currentTable.value, key, item[key], item.type),
        label: getGenericSchema().find(field => field.key === key)?.label || formatGenericFieldLabel(key)
    })).filter(field => field.images.length)
}
const deviceImageProcessing = ref(false)
const avatarImageProcessing = ref(false)
const historyImageProcessing = ref(false)
const historyUpcyclingProcessing = ref(false)
const imageProcessing = computed(() => deviceImageProcessing.value || avatarImageProcessing.value || historyImageProcessing.value || historyUpcyclingProcessing.value)
const userProfileFields = [
    { key: 'nickname', label: '昵称' }, { key: 'bio', label: '个人简介' },
    { key: 'email', label: '邮箱' }, { key: 'location', label: '所在地' }
]
function isImageData(value) { return typeof value === 'string' && (/^data:image\//i.test(value) || /^[A-Za-z0-9+/]{100,}={0,2}$/.test(value)) }
function onHistoryDeletedChange(event) {
    editForm.value.userDeleted = !!event.detail.value
    editForm.value.userDeletedAt = editForm.value.userDeleted ? (editForm.value.userDeletedAt || new Date().toISOString()) : ''
}
const databaseGrid = ref(null)
const databaseView = ref('card')
const upperFiltersExpanded = ref(false)
const graphColumn = ref('')
watch(currentTable, () => { graphColumn.value = '' })
function focusGraphField(field) {
    graphColumn.value = field?.table === currentTable.value ? field.column : ''
    if (graphColumn.value && !sqlResult.value && databaseView.value === 'card') {
        databaseView.value = 'table'
        upperFiltersExpanded.value = false
    }
}
function setDatabaseView(view) {
    if (view === 'card' && sqlResult.value && !syncSqlToTable(sqlResult.value.sql, { cardsOnly: true })) {
        uni.showToast({ title: '此查询无法转换为卡片记录筛选，请使用表格查看', icon: 'none' })
        return
    }
    const enteringTable = view === 'table' && databaseView.value !== 'table'
    const projection = (currentTable.value === 'UserCost' ? userCostVisibleColumns.value : visibleSqlColumns.value)?.slice() || null
    const selectAll = sqlSelectAll.value
    const querySql = editorListSql.value
    if (enteringTable) upperFiltersExpanded.value = false
    databaseView.value = view
    try { uni.setStorageSync('admin-database-view', view) } catch {}
    if (enteringTable && !sqlResult.value && (projection || selectAll)) {
        const table = currentTable.value
        nextTick(() => {
            if (databaseView.value !== 'table' || sqlResult.value || currentTable.value !== table) return
            const available = new Set(Object.keys(tableData.value[0] || {}).filter(key => !/(password|passwd|secret|token|salt|hash|credential|privatekey)/i.test(key)))
            if (selectAll && getGenericSchema().some(field => !available.has(field.key))) {
                // Cards use full native records; wildcard tables need the actual
                // SQL when the native endpoint omits database columns.
                sqlPanel.value?.executeDirect(querySql)
                return
            }
            sqlSelectAll.value = selectAll
            databaseGrid.value?.setColumns(projection)
        })
    }
}
function initializeDatabaseView() {
    try {
        const saved = uni.getStorageSync('admin-database-view')
        if (saved === 'card' || saved === 'table') { databaseView.value = saved; return }
        const info = typeof uni.getWindowInfo === 'function' ? uni.getWindowInfo() : uni.getSystemInfoSync()
        databaseView.value = Number(info?.windowWidth) >= 768 ? 'table' : 'card'
    } catch { databaseView.value = 'card' }
}
const columnQueries = ref({})
const currentColumnQuery = computed(() => columnQueries.value[currentTable.value] || { filters: [], sortField: '', direction: '' })
const showingUserDrill = computed(() => userDrill.value?.name === currentTable.value && relationUserId.value != null &&
    userDrill.value?.signature === JSON.stringify([currentColumnQuery.value.columnsJoin, currentColumnQuery.value.filters]))
function applyColumnQuery(query) {
    columnQueries.value = { ...columnQueries.value, [currentTable.value]: query }
    syncUpperFiltersFromColumns()
    currentPage.value = 1
    loadTableData()
}

// Simple upper controls and column filters share the same conditions.
function upperFilterBindings() {
    return {
        Message: [
            ['type', messageTypeFilterIndex, messageTypeFilterOptions], ['isRead', readStatusFilterIndex, readStatusFilterOptions],
            ['isWithdraw', withdrawStatusFilterIndex, withdrawStatusFilterOptions],
            ['isDeletedBySender', senderDeletedFilterIndex, deletedFilterOptions], ['isDeletedByReceiver', receiverDeletedFilterIndex, deletedFilterOptions]
        ],
        Chat: [['relationship', relationshipFilterIndex, relationshipFilterOptions], ['mute', muteFilterIndex, muteFilterOptions], ['top', topFilterIndex, topFilterOptions]],
        History: [['source', sourceFilterIndex, sourceFilterOptions]],
        Device: [['review', reviewFilterIndex, reviewFilterOptions], ['status', statusFilterIndex, statusFilterOptions], ['type', binTypeFilterIndex, binTypeFilterOptions]]
    }[currentTable.value] || []
}
function upperDateField() {
    if (currentTable.value === 'Chat') return '' // This endpoint has no date filter.
    const field = currentTable.value === 'Message' ? 'sendTime' : currentTable.value === 'UserDevice' ? 'lastActiveAt' : 'createdAt'
    return getGenericSchema().some(item => item.key === field && ['DATE', 'DATEONLY'].includes(String(item.type).toUpperCase())) ? field : ''
}
function columnSupportsUpperField(field) {
    return getGenericSchema().some(item => item.key === field && ['STRING', 'CHAR', 'TEXT', 'UUID', 'ENUM', 'INTEGER', 'BIGINT', 'FLOAT', 'DOUBLE', 'DECIMAL', 'REAL', 'TINYINT', 'SMALLINT', 'BOOLEAN', 'DATE', 'DATEONLY'].includes(String(item.type).toUpperCase()))
}
function updateUpperColumnFilter(field, operators, condition) {
    if (!field || !columnSupportsUpperField(field)) return
    const query = currentColumnQuery.value
    const sameField = (query.filters || []).filter(item => item.field === field)
    // The upper controls represent AND conditions; replace an OR group as a unit.
    const replaceGroup = sameField.some(item => item.join === 'or')
    const filters = (query.filters || []).filter(item => item.field !== field || (!replaceGroup && !operators.includes(item.operator)))
    if (condition && filters.length >= 20) {
        uni.showToast({ title: '最多添加20个条件', icon: 'none' })
        syncUpperFiltersFromColumns()
        return
    }
    if (condition) filters.push(condition)
    columnQueries.value = { ...columnQueries.value, [currentTable.value]: { ...query, filters } }
    if (replaceGroup) syncUpperFiltersFromColumns()
}
function setUpperColumnSelection(field, index, options) {
    const value = options.value[Number(index)]?.value
    updateUpperColumnFilter(field, ['equals', 'contains', 'gt', 'gte', 'lt', 'lte', 'null', 'notNull'],
        value === null || value === undefined ? null : { field, operator: 'equals', value: String(value) })
}
function syncUpperFiltersFromColumns() {
    const filters = currentColumnQuery.value.filters || []
    for (const [field, index, options] of upperFilterBindings()) {
        const matching = filters.filter(item => item.field === field)
        const selected = matching.length === 1 && matching[0].operator === 'equals'
            ? options.value.findIndex(option => option.value !== null && String(option.value) === String(matching[0].value)) : -1
        index.value = selected > 0 ? selected : 0
    }
    const field = upperDateField()
    if (field) {
        const matches = filters.filter(item => item.field === field)
        const isOrGroup = matches.length > 1 && matches.some(item => item.join === 'or')
        const simpleDate = (operator, other) => {
            if (isOrGroup) return ''
            const candidates = matches.filter(item => [operator, other].includes(item.operator))
            return candidates.length === 1 && candidates[0].operator === operator && /^\d{4}-\d{2}-\d{2}(?:[ T]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?)?$/.test(candidates[0].value) ? candidates[0].value : ''
        }
        startDate.value = simpleDate('gte', 'gt')
        endDate.value = simpleDate('lte', 'lt')
    }
}
const activeFilterCount = computed(() => {
    const filters = currentColumnQuery.value.filters || []
    let count = filters.length
    for (const [field, index] of upperFilterBindings()) {
        if (Number(index.value) > 0 && !filters.some(item => item.field === field)) count += 1
    }
    const dateField = upperDateField()
    if (startDate.value && !filters.some(item => item.field === dateField && ['gt', 'gte'].includes(item.operator))) count += 1
    if (endDate.value && !filters.some(item => item.field === dateField && ['lt', 'lte'].includes(item.operator))) count += 1
    return count
})
function upperFilterLabel(field, options, index) {
    const filters = (currentColumnQuery.value.filters || []).filter(item => item.field === field)
    return filters.length && Number(index) === 0 ? '列筛选中' : options[Number(index)]?.label || '全部'
}
function upperDateLabel(bound, value) {
    if (value) return value
    const field = upperDateField()
    const operators = bound === 'start' ? ['gte', 'gt', 'equals', 'null', 'notNull'] : ['lte', 'lt', 'equals', 'null', 'notNull']
    return field && (currentColumnQuery.value.filters || []).some(item => item.field === field && operators.includes(item.operator)) ? '列筛选中' : '选择日期'
}
function upperDateHasTime() { return getGenericSchema().find(field => field.key === upperDateField())?.type === 'DATE' }
function upperTime(value) { return /[ T](\d{2}:\d{2})/.exec(value)?.[1] || '00:00' }
function onUpperTimeChange(bound, event) {
    const state = bound === 'start' ? startDate : endDate
    const suffix = /[ T]\d{2}:\d{2}(:\d{2}(?:\.\d+)?)?$/.exec(state.value)?.[1] || ':00'
    const change = { detail: { value: `${state.value.slice(0, 10)} ${event.detail.value}${suffix}` } }
    if (bound === 'start') onStartDateChange(change)
    else onEndDateChange(change)
}

const gridDrafts = ref({})
const gridSubmitting = ref(false)
const currentGridDrafts = computed(() => gridDrafts.value[currentTable.value] || {})
function getInlineEditFields() {
    if (isSpecialTable(currentTable.value)) {
        const schema = getGenericSchema(currentTable.value)
        const fields = getBulkEditableFields().map(field => ({ ...(schema.find(column => column.key === field.key) || {}), ...field }))
        if (currentTable.value === 'Device') {
            const labels = { longitude: '经度', latitude: '纬度', mapType: '地图类型', coordinateSystem: '坐标系', callback_url: '回调地址' }
            return [...fields, ...Object.keys(labels).filter(key => schema.some(column => column.key === key)).map(key => {
                const column = schema.find(entry => entry.key === key) || {}
                return { ...column, ...makeBulkField(key, labels[key], column.type || 'STRING') }
            })]
        }
        if (currentTable.value === 'History') {
            const additions = [makeBulkField('userId', '用户 ID', 'INTEGER'), makeBulkField('userDeleted', '用户已删除', 'BOOLEAN'), makeBulkField('userDeletedAt', '删除时间', 'DATE')]
            return [...fields, ...additions.filter(field => schema.some(column => column.key === field.key)).map(field => ({ ...(schema.find(column => column.key === field.key) || {}), ...field }))]
        }
        if (currentTable.value === 'Message') {
            return [...fields, ...['senderId', 'receiverId', 'refId'].map(key => {
                const column = schema.find(entry => entry.key === key) || {}
                const labels = { senderId: '发送者 ID', receiverId: '接收者 ID', refId: '引用消息 ID' }
                return { ...column, ...makeBulkField(key, labels[key], 'INTEGER') }
            })]
        }
        if (currentTable.value === 'User') {
            return [...fields, ...['username', 'nickname', 'bio', 'email', 'location'].map(key => {
                const schema = getGenericSchema('User').find(field => field.key === key) || { key, type: 'STRING', allowNull: true }
                return { ...schema, ...makeBulkField(key, schema.label || formatGenericFieldLabel(key), schema.type || 'STRING') }
            })]
        }
        return fields
    }
    const unsafe = /(password|passwd|secret|token|salt|hash|credential|image|avatar|photo|blob|privatekey)/i
    return getGenericEditFields().filter(field => !field.primaryKey && !field.autoIncrement && !field.generated && !field.writeOnly && !unsafe.test(field.key))
        .filter(field => !(currentTable.value === 'UserIdentity' && ['userId', 'evidenceAttemptId', 'maskedName', 'maskedNumber'].includes(field.key)))
}
function stageGridEdit({ item, key, value, table = currentTable.value, rowKey = getSelectionKey(item) }) {
    if (gridSubmitting.value) return
    const existing = gridDrafts.value[table]?.[rowKey]
    const changes = { ...(existing?.changes || {}) }
    if (JSON.stringify(value) === JSON.stringify(item[key] ?? null)) delete changes[key]
    else changes[key] = value
    const entries = { ...(gridDrafts.value[table] || {}) }
    if (Object.keys(changes).length) entries[rowKey] = { item: existing?.item || { ...item }, changes }
    else delete entries[rowKey]
    gridDrafts.value = { ...gridDrafts.value, [table]: entries }
}
function discardGridEdits() {
    if (gridSubmitting.value || !Object.keys(currentGridDrafts.value).length) return
    const table = currentTable.value
    showAppModal(page, { title: '放弃未提交的修改', content: '确定清除当前表的全部草稿吗？', confirmText: '放弃修改',
        success: result => { if (result.confirm) gridDrafts.value = { ...gridDrafts.value, [table]: {} } } })
}
async function submitGridEdits() {
    if (gridSubmitting.value) return
    const table = currentTable.value, entries = Object.entries(gridDrafts.value[table] || {})
    if (!entries.length) return
    gridSubmitting.value = true
    let succeeded = 0, failed = 0, firstError = ''
    try {
        uni.showLoading({ title: '提交中…', mask: true })
        for (const [key, draft] of entries) {
            try {
                const response = await updateDatabaseRecord(draft.item, draft.changes, table)
                if (response?.code !== 0) throw new Error(response?.msg || '保存失败')
                const remaining = { ...(gridDrafts.value[table] || {}) }
                delete remaining[key]
                gridDrafts.value = { ...gridDrafts.value, [table]: remaining }
                succeeded++
            } catch (error) { failed++; if (!firstError) firstError = error?.message || error?.msg || '保存失败' }
        }
    } finally {
        gridSubmitting.value = false
        uni.hideLoading()
    }
    if (currentTable.value === table && succeeded) await refreshAfterMutation()
    uni.showModal({ title: '提交结果', content: failed ? `成功 ${succeeded} 条，失败 ${failed} 条。失败草稿已保留。\n${firstError}` : `已提交 ${succeeded} 条记录。`, showCancel: false })
}
const selectionMode = ref(false)
const selectedRecordKeys = ref([])
const showBulkEditModal = ref(false)
const bulkEditFields = ref([])
const bulkEditFieldLabels = ref([])
const selectedBulkField = ref(null)
const bulkEditFieldIndex = ref(0)
const bulkEditOptionIndex = ref(0)
const bulkEditValue = ref('')
const bulkEditBoolean = ref(false)
const adminUser = ref(false)
const tablesCollapsed = ref(false)
const specialTables = new Set(['User', 'Device', 'UserDevice', 'History', 'Message', 'Chat'])
const tableSchemas = ref({})
const genericUserIdFields = ref([])
const genericUserNames = ref({})
const historyImageLoading = ref(false)
const historyDetailLoadFailed = ref(false)
let historyImageRequestId = 0

// 搜索相关
const searchKeyword = ref('')
const searchTimer = ref(null)

// 时间筛选相关
const startDate = ref('')
const endDate = ref('')

// Messages表筛选
const messageTypeFilterIndex = ref(0)
const messageTypeFilterOptions = ref([
    { label: '全部类型', value: null },
    { label: '文本', value: 'text' },
    { label: '图片', value: 'image' },
    { label: '语音', value: 'voice' },
    { label: '视频', value: 'video' },
    { label: '文件', value: 'file' },
    { label: '位置', value: 'location' },
    { label: '其他', value: 'others' }
])
const readStatusFilterIndex = ref(0)
const readStatusFilterOptions = ref([
    { label: '全部', value: null },
    { label: '已读', value: true },
    { label: '未读', value: false }
])
const withdrawStatusFilterIndex = ref(0)
const withdrawStatusFilterOptions = ref([
    { label: '全部', value: null },
    { label: '已撤回', value: true },
    { label: '未撤回', value: false }
])
const senderDeletedFilterIndex = ref(0)
const receiverDeletedFilterIndex = ref(0)
const deletedFilterOptions = ref([
    { label: '全部', value: null },
    { label: '已删除', value: true },
    { label: '未删除', value: false }
])

// Chat表筛选
const relationshipFilterIndex = ref(0)
const relationshipFilterOptions = ref([
    { label: '全部关系', value: null },
    { label: '好友', value: 'friend' },
    { label: '客服', value: 'customer_s' },
    { label: '客户', value: 'customer_c' },
    { label: '陌生人', value: 'stranger' }
])
const muteFilterIndex = ref(0)
const muteFilterOptions = ref([
    { label: '全部', value: null },
    { label: '免打扰', value: true },
    { label: '开启提醒', value: false }
])
const topFilterIndex = ref(0)
const topFilterOptions = ref([
    { label: '全部', value: null },
    { label: '已置顶', value: true },
    { label: '未置顶', value: false }
])

// History表筛选
const sourceFilterIndex = ref(0)
const sourceFilterOptions = ref([
    { label: '全部来源', value: null },
    { label: '在线识别', value: 'online' },
    { label: '设备分类', value: 'device' }
])

// Bin表筛选
const reviewFilterIndex = ref(0)
const reviewFilterOptions = ref([
    { label: '全部', value: null },
    { label: '已审核', value: true },
    { label: '未审核', value: false }
])
const statusFilterIndex = ref(0)
const statusFilterOptions = ref([
    { label: '全部状态', value: null },
    { label: '在线', value: 'online' },
    { label: '离线', value: 'offline' }
])
const binTypeFilterIndex = ref(0)
const binTypeFilterOptions = ref([
    { label: '全部类型', value: null },
    { label: '智能垃圾桶', value: 'smart' },
    { label: '普通垃圾桶', value: 'normal' }
])

// 分页相关
const currentPage = ref(1)
const pageJumpInput = ref('')
const pageSize = ref(20)
// 常用分页选项；SQL 中指定的其他条数会自动加入，默认仍为 20 条。
const pageSizeOptions = [10, 20, 50, 100, 200]
const totalCount = ref(0)
const totalPages = ref(0)

// 数据表配置（已由后端模型注册表动态提供）
const legacyTableCatalog = [
    { name: 'UserIdentity', label: '用户实名认证记录表', icon: 'user_identity_table' },
    { name: 'User', label: '用户表', icon: 'user_table' },
    { name: 'UserCost', label: '用户日成本表', icon: 'user_cost_table' },
    { name: 'BinReport', label: '垃圾桶点位反馈表', icon: 'bin_report_photo_table' },
    { name: 'BinReportPhoto', label: '垃圾桶报错照片表', icon: 'bin_report_photo_table' },
    { name: 'RagSearchStat', label: '知识检索统计表', icon: 'rag_search_stat_table' },
    { name: 'Device', label: '设备表', icon: 'device_table' },
    { name: 'Bin', label: '垃圾桶表', icon: '' },
    { name: 'FriendRequest', label: '好友申请表', icon: 'friend_request_table' },
    { name: 'UserDevice', label: '用户设备表', icon: 'user_device_relation_table' },
    { name: 'History', label: '历史记录表', icon: 'recognition_history_table' },
    { name: 'Message', label: '私聊消息表', icon: 'private_message_table' },
    { name: 'Chat', label: '会话关系表', icon: 'chat_session_relation_table' },
    { name: 'ChatGroup', label: '群聊表', icon: 'group_chat_table' },
    { name: 'ChatGroupMember', label: '群成员关系表', icon: 'group_member_relation_table' },
    { name: 'GroupMessage', label: '群消息表', icon: 'group_message_table' },
    { name: 'PurchaseRecord', label: '购买记录表', icon: 'purchase_record_table' },
    { name: 'CommunityDailyStat', label: '社区日统计表', icon: 'community_daily_stat_table' },
    { name: 'AiChatMessage', label: 'AI 对话表', icon: 'ai_chat_message_table' },
    { name: 'AiSessionMeta', label: 'AI 会话元数据表', icon: 'ai_conversation_table' },
    { name: 'AiChatAction', label: 'AI 执行动作表', icon: 'ai_chat_action_table' },
    { name: 'AiSetting', label: 'AI 设置表', icon: 'ai_setting_table',
        description: '修改全局配置时同步运行配置和本地配置文件。' },
    { name: 'BookingSlot', label: '预约并发锁表', icon: 'booking_slot_table',
        description: '预约并发控制使用的锁记录，修改后会影响预约并发控制。' },
    { name: 'ChatPushDevice', label: '聊天推送设备表', icon: 'chat_push_device_table',
        description: 'App 推送设备绑定。可修改用户、安装标识和有效期，原始推送凭证不展示。' },
    { name: 'CommunityNotification', label: '社区互动通知表', icon: 'community_notification_table' },
    { name: 'GroupMessageDeletion', label: '群消息删除记录表', icon: 'group_message_deletion_table' },
    { name: 'UserNotification', label: '用户业务通知表', icon: 'user_notification_table' },
    { name: 'ShopRecommendation', label: '商品推荐表', icon: 'product_recommendation_table' },
    { name: 'AchievementUnlock', label: '成就解锁表', icon: 'achievement_unlock_table' },
    { name: 'ChallengeRecord', label: '挑战记录表', icon: 'challenge_record_table' },
    { name: 'ChallengeQuestion', label: '挑战题库表', icon: 'challenge_question_table' },
    { name: 'BookingOrder', label: '预约订单表', icon: 'reservation_order_table' },
    { name: 'WasteType', label: '回收种类表', icon: 'classification_table' },
    { name: 'Community', label: '社区表', icon: 'community_table' },
    { name: 'RegionNode', label: '地区节点表', icon: 'region_node_table' },
    { name: 'UserCommunity', label: '用户社区表', icon: 'user_community_relation_table' },
    { name: 'Post', label: '帖子表', icon: 'community_post_table' },
    { name: 'Comment', label: '评论表', icon: 'post_comment_table' },
    { name: 'PostLike', label: '帖子点赞表', icon: 'post_like_table' },
    { name: 'Prize', label: '奖品表', icon: 'prize_table' },
    { name: 'LotteryConfig', label: '抽奖配置表', icon: 'lottery_config_table' },
    { name: 'LotteryRecord', label: '抽奖记录表', icon: 'lottery_record_table' },
    { name: 'ServicePoint', label: '服务点表', icon: 'service_point_table' },
    { name: 'MaintenanceTask', label: '运维任务表', icon: 'maintenance_task_table' },
    { name: 'OperationTask', label: '运营任务表', icon: 'operation_task_table' },
    { name: 'SortingCenterEvent', label: '分拣中心事件表', icon: 'sorting_center_event_table' },
    { name: 'DeviceDepositEvent', label: '设备投递事件表', icon: 'device_deposit_event_table' },
    { name: 'AlgorithmTelemetrySample', label: '算法遥测样本表', icon: 'algorithm_telemetry_sample_table' },
    { name: 'AlgorithmPrediction', label: '算法预测表', icon: 'algorithm_prediction_table' },
    { name: 'ShopProduct', label: '商城商品表', icon: 'shop_product_table' },
    { name: 'UserLoginEvent', label: '用户登录记录表', icon: 'user_login_location_table' },
    { name: 'UserMfa', label: '用户多因素认证配置表', icon: 'shield_captcha' },
    { name: 'MfaChallenge', label: '多因素认证挑战表', icon: 'challenge_checklist' },
    { name: 'BiometricCredential', label: '生物识别凭据表', icon: 'biometric_credential_table' },
    { name: 'BiometricChallenge', label: '生物识别挑战表', icon: 'biometric_challenge_table' },
    { name: 'PlatformLoginCredential', label: '平台登录凭据表', icon: 'platform_login_credential_table' },
    { name: 'PlatformLoginChallenge', label: '平台登录挑战表', icon: 'platform_login_challenge_table' },
    { name: 'CollectorProfile', label: '回收员资料表', icon: 'collector_profile_table' },
    { name: 'CollectorProfileArea', label: '回收员资料范围表', icon: 'pin' },
    { name: 'CollectorApplication', label: '回收员申请表', icon: 'collector_application_table' },
    { name: 'CollectorApplicationArea', label: '回收员申请范围表', icon: 'nearby_map' },
    { name: 'CollectorScheduleDay', label: '回收员单日排班表', icon: 'collector_availability_table' },
    { name: 'CollectorWeeklySchedule', label: '回收员每周排班表', icon: 'collector_weekly_schedule_table' },
    { name: 'RecyclingPhoto', label: '回收照片表', icon: 'recycling_photo_table' },
    { name: 'RecyclingServiceArea', label: '回收服务区域表', icon: 'recycling_service_area_table' },
    { name: 'RecyclingLock', label: '回收并发锁表', icon: 'recycling_lock_table' },
    { name: 'BookingOrderEvent', label: '预约订单事件表', icon: 'booking_order_event_table' },
    { name: 'BookingChatBinding', label: '预约聊天绑定表', icon: 'booking_chat_binding_table' },
    { name: 'RecyclingRequest', label: '回收请求去重表', icon: 'recycling_request_table' },
    { name: 'RecyclingDelivery', label: '回收通知投递表', icon: 'recycling_delivery_table' },
    { name: 'RecyclingDeviceDelivery', label: '回收设备投递回执表', icon: 'recycling_device_delivery_table' }
]

// 只调整表选择区的展示顺序；新表保持后端返回顺序，仍可自动显示。
const tableSelectionOrder = [
    // 用户与账号安全
    'User', 'UserCost', 'UserIdentity', 'UserLoginEvent', 'UserMfa', 'MfaChallenge',
    'BiometricCredential', 'BiometricChallenge', 'PlatformLoginCredential', 'PlatformLoginChallenge', 'UserNotification',
    // 识别与 AI
    'History', 'AiSessionMeta', 'AiChatMessage', 'AiChatAction', 'AiSetting', 'RagSearchStat',
    // 私聊与群聊
    'Chat', 'Message', 'FriendRequest', 'ChatPushDevice', 'ChatGroup', 'ChatGroupMember', 'GroupMessage', 'GroupMessageDeletion',
    // 社区
    'RegionNode', 'Community', 'UserCommunity', 'CommunityDailyStat', 'Post', 'Comment', 'PostLike', 'CommunityNotification',
    // 设备与运营
    'Device', 'Bin', 'UserDevice', 'BinReport', 'BinReportPhoto', 'DeviceDepositEvent',
    'ServicePoint', 'OperationTask', 'MaintenanceTask', 'SortingCenterEvent', 'AlgorithmTelemetrySample', 'AlgorithmPrediction',
    // 预约与回收
    'WasteType', 'BookingOrder', 'BookingOrderEvent', 'BookingChatBinding', 'BookingSlot', 'RecyclingLock',
    'RecyclingServiceArea', 'CollectorProfile', 'CollectorProfileArea', 'CollectorApplication', 'CollectorApplicationArea', 'CollectorScheduleDay', 'CollectorWeeklySchedule',
    'RecyclingPhoto', 'RecyclingRequest', 'RecyclingDelivery', 'RecyclingDeviceDelivery',
    // 商城、挑战和抽奖
    'ShopProduct', 'PurchaseRecord', 'ShopRecommendation', 'AchievementUnlock', 'ChallengeQuestion', 'ChallengeRecord',
    'Prize', 'LotteryConfig', 'LotteryRecord'
]
const tableSelectionRank = new Map(tableSelectionOrder.map((name, index) => [name, index]))
const tables = ref([])

// 当前表数据
const tableData = ref([])

// 选择器数据
const binTypes = ['smart', 'normal']
const binTypeLabels = { 'smart': '智能垃圾桶', 'normal': '普通垃圾桶' }
// 垃圾分类
const categories = ['可回收垃圾', '有害垃圾', '厨余垃圾', '其他垃圾']
// 修正：source 只有 'online' 和 'device' 两个值
const sources = ['online', 'device']
const sourceLabels = {
    'online': '在线识别',
    'device': '设备分类'
}
// 消息类型
const messageTypes = ['text', 'image', 'voice', 'video', 'file', 'location', 'others']
const messageTypeLabels = {
    'text': '文本',
    'image': '图片',
    'voice': '语音',
    'video': '视频',
    'file': '文件',
    'location': '位置',
    'others': '其他'
}
// 聊天关系类型
const chatRelationships = ['friend', 'customer_s', 'customer_c', 'stranger']
const chatRelationshipLabels = {
    'friend': '好友',
    'customer_s': '客服',
    'customer_c': '客户',
    'stranger': '陌生人'
}

// 方法
function formatTime(timestamp) {
    if (!timestamp) return '-'
    const date = new Date(timestamp)
    const now = new Date()
    const diffMinutes = Math.floor((now - date) / 60000)

    if (diffMinutes < 1) return '刚刚'
    if (diffMinutes < 60) return `${diffMinutes}分钟前`

    const diffHours = Math.floor(diffMinutes / 60)
    if (diffHours < 24) return `${diffHours}小时前`

    const diffDays = Math.floor(diffHours / 24)
    if (diffDays < 7) return `${diffDays}天前`

    return date.toLocaleDateString()
}

// 格式化完整时间 (用于编辑表单显示)
function formatFullTime(timestamp) {
    if (!timestamp) return '暂无'
    const date = new Date(timestamp)
    const year = date.getFullYear()
    const month = String(date.getMonth() + 1).padStart(2, '0')
    const day = String(date.getDate()).padStart(2, '0')
    const hours = String(date.getHours()).padStart(2, '0')
    const minutes = String(date.getMinutes()).padStart(2, '0')
    const seconds = String(date.getSeconds()).padStart(2, '0')
    return `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`
}

function getCurrentTableLabel() {
    const table = tables.value.find(t => t.name === currentTable.value)
    return table ? table.label : ''
}

function toggleTablesCollapsed() {
    tablesCollapsed.value = !tablesCollapsed.value
}

function isSpecialTable(tableName) {
    return specialTables.has(tableName)
}

function getTableMeta(tableName) {
    return tables.value.find(t => t.name === tableName) || null
}

function selectRelationTable(name) {
    const table = getTableMeta(name)
    if (table) {
        selectTable(table)
        scrollToRelationSection('database-records')
    }
}

function canEditCurrentTable() {
    return legacyTableCatalog.find(table => table.name === currentTable.value)?.editable !== false
        && getTableMeta(currentTable.value)?.editable !== false
}

function getTableRowId(item = {}) {
    if (currentTable.value === 'Chat') {
        return `${item.userId ?? '-'} / ${item.otherId ?? '-'}`
    }
    if (currentTable.value === 'UserDevice') {
        return `${item.userId ?? '-'} / ${item.deviceId ?? '-'}`
    }

    const primaryKeys = getTableMeta(currentTable.value)?.primaryKeys || []
    if (primaryKeys.length > 1) {
        return primaryKeys.map(key => item[key] ?? '-').join(' / ')
    }
    return item[primaryKeys[0]] ?? item.id ?? '-'
}

function getTableRowKey(item = {}, index = 0) {
    return `${currentTable.value}:${getTableRowId(item)}:${index}`
}

function formatGenericFieldLabel(key) {
    return String(key || '')
        .replace(/_/g, ' ')
        .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
        .replace(/\s+/g, ' ')
        .trim()
        .replace(/^./, ch => ch.toUpperCase())
}

// 字段标签展示：截取第一个标点符号前的内容，仍过长时再截断
function trimSchemaLabel(label) {
    const text = String(label ?? '').trim()
    if (!text) return text
    const chars = Array.from(text.split(/[，。；：、,;:（(【[\/]/)[0].trim() || text)
    return chars.length > 12 ? chars.slice(0, 12).join('') + '…' : chars.join('')
}

function normalizeSchemaLabels(schema) {
    return Array.isArray(schema) ? schema.map(field => (field?.label ? { ...field, label: trimSchemaLabel(field.label) } : field)) : schema
}

function mergeTablesFromStats(statsTables = []) {
    const mergedTables = (Array.isArray(statsTables) ? statsTables : [])
        .map(rawTable => {
            const name = String(rawTable?.name || '').trim()
            const catalogEntry = legacyTableCatalog.find(item => item.name === name)
            return {
                ...rawTable,
                name,
                label: rawTable?.label === `${formatGenericFieldLabel(name)}表`
                    ? (catalogEntry?.label || rawTable.label)
                    : (rawTable?.label || catalogEntry?.label || `${formatGenericFieldLabel(name)}表`),
                icon: catalogEntry?.icon || 'database',
                editable: rawTable?.editable !== false && catalogEntry?.editable !== false,
                description: rawTable?.description || catalogEntry?.description || '',
                unmappedIcon: !catalogEntry?.icon,
                count: Number(rawTable?.count || 0),
                primaryKeys: Array.isArray(rawTable?.primaryKeys) ? rawTable.primaryKeys : []
            }
        })
        .filter(table => table.name)
        .sort((a, b) => (tableSelectionRank.get(a.name) ?? tableSelectionOrder.length) - (tableSelectionRank.get(b.name) ?? tableSelectionOrder.length))

    tables.value = mergedTables
    if (!mergedTables.some(table => table.name === currentTable.value)) {
        currentTable.value = mergedTables[0]?.name || ''
    }
}

async function hydrateMissingTableCounts(statsTables = []) {
    const normalizedStatsNames = new Set((Array.isArray(statsTables) ? statsTables : [])
        .map(table => String(table?.name || '').trim())
        .filter(Boolean))
    const missingTables = tables.value.filter(table =>
        !normalizedStatsNames.has(table.name) &&
        !isSpecialTable(table.name)
    )

    await Promise.all(missingTables.map(async table => {
        try {
            const response = await getGenericTableList(table.name, { page: 1, pageSize: 1 })
            if (response && response.code === 0) {
                table.count = Number(response.data?.total || 0)
                if (Array.isArray(response.data?.schema) && response.data.schema.length) {
                    tableSchemas.value[table.name] = normalizeSchemaLabels(response.data.schema)
                }
            }
        } catch (error) {
            console.warn(`加载 ${table.name} 初始条数失败:`, error)
        }
    }))
}

function getGenericSchema(tableName = currentTable.value) {
    const schema = tableSchemas.value?.[tableName]
    if (tableName === 'UserCost' && Array.isArray(schema)) return [...schema.filter(field => !/^migrated(?:Qwen|Deepseek|Image|Speech|Identity)Cost$/.test(field.key)),
        { key: 'totalCost', label: '总成本（元）', type: 'DECIMAL', generated: true, readOnly: true }]
    return Array.isArray(schema) ? schema : []
}

function getGenericPrimaryKeyField(tableName = currentTable.value) {
    const schema = getGenericSchema(tableName)
    return schema.find(field => field.primaryKey) || schema.find(field => field.key === 'id') || null
}

function getGenericRecordKey(item = {}, tableName = currentTable.value) {
    const primaryKeys = getGenericSchema(tableName).filter(field => field.primaryKey).map(field => field.key)
    if (primaryKeys.length > 1) {
        if (primaryKeys.some(key => item[key] === undefined || item[key] === null || item[key] === '')) {
            throw new Error('记录缺少完整主键，请刷新后重试')
        }
        return JSON.stringify(Object.fromEntries(primaryKeys.map(key => [key, item[key]])))
    }
    const primaryKeyField = getGenericPrimaryKeyField(tableName)
    if (!primaryKeyField) return item.id
    return item[primaryKeyField.key] !== undefined ? item[primaryKeyField.key] : item.id
}

function isNumericSchemaType(type) {
    return ['INTEGER', 'BIGINT', 'FLOAT', 'DOUBLE', 'DECIMAL', 'REAL', 'TINYINT', 'SMALLINT'].includes(String(type || '').toUpperCase())
}

function isTextSchemaType(type) {
    return ['TEXT', 'CLOB'].includes(String(type || '').toUpperCase())
}

function isJsonSchemaType(type) {
    return ['JSON', 'JSONB', 'ARRAY'].includes(String(type || '').toUpperCase())
}

function isDateSchemaType(type) {
    return ['DATE', 'DATEONLY'].includes(String(type || '').toUpperCase())
}

function buildGenericFieldMeta(field = {}) {
    const type = String(field.type || 'STRING').toUpperCase()
    const isBoolean = type === 'BOOLEAN'
    const isEnum = type === 'ENUM'
    const editor = isBoolean ? 'switch' : (isEnum ? 'select' : (isTextSchemaType(type) || isJsonSchemaType(type) ? 'textarea' : 'input'))
    const options = isEnum ? (Array.isArray(field.values) ? field.values.map(value => ({ label: String(value), value })) : []) : []
    const locked = !!field.autoIncrement || (!!field.primaryKey && editMode.value === 'edit') || (currentTable.value === 'UserIdentity' && editMode.value === 'edit' && ['userId', 'evidenceAttemptId', 'maskedName', 'maskedNumber'].includes(field.key))
    return {
        ...field,
        label: field.label || formatGenericFieldLabel(field.key),
        editor,
        options,
        locked,
        inputType: isNumericSchemaType(type) ? 'digit' : (isDateSchemaType(type) ? 'text' : 'text'),
        required: !field.allowNull && !field.autoIncrement && !(field.writeOnly && editMode.value === 'edit'),
        placeholder: isJsonSchemaType(type)
            ? '请输入 JSON'
            : (isDateSchemaType(type) ? '请输入日期或时间字符串' : `请输入${field.label || formatGenericFieldLabel(field.key)}`)
    }
}

function getGenericEditFields(tableName = currentTable.value) {
    return getGenericSchema(tableName)
        .filter(field => !field.readOnly && !['createdAt', 'updatedAt', 'deletedAt'].includes(field.key))
        .filter(field => !(editMode.value === 'add' && (field.autoIncrement || field.generated)))
        .map(field => buildGenericFieldMeta(field))
}

function getGenericDisplayValue(field) {
    if (!field) return '请选择'
    const current = editForm.value?.[field.key]
    if (current === undefined || current === null || current === '') {
        return field.placeholder || '请选择'
    }
    const selected = field.options.find(option => String(option.value) === String(current))
    return selected ? selected.label : String(current)
}

function coerceGenericValue(field, value, mode = editMode.value) {
    const type = String(field.type || 'STRING').toUpperCase()
    if (mode === 'add' && field.autoIncrement) return undefined
    if (field.editor === 'switch') return !!value
    if (type === 'BIGINT' && value !== '' && value !== null && value !== undefined) {
        if (!/^-?\d+$/.test(String(value))) throw new Error(`${field.label || field.key} 必须为整数`)
        return String(value)
    }
    if (isNumericSchemaType(type)) {
        if (value === '' || value === null || value === undefined) {
            return field.allowNull ? null : (field.defaultValue !== undefined ? field.defaultValue : '')
        }
        const parsed = Number(value)
        return Number.isNaN(parsed) ? value : parsed
    }
    if (isJsonSchemaType(type)) {
        if (value === '' || value === null || value === undefined) {
            return field.allowNull ? null : null
        }
        if (typeof value !== 'string') return value
        const text = value.trim()
        if (!text) return field.allowNull ? null : null
        try {
            return JSON.parse(text)
        } catch (error) {
            throw new Error(`${field.label || field.key} 不是有效的 JSON`)
        }
    }
    if (isDateSchemaType(type)) {
        return value === undefined || value === null || value === '' ? (field.allowNull ? null : '') : String(value)
    }
    return value === undefined || value === null || value === '' ? (field.allowNull ? null : '') : value
}

function buildGenericEditForm(tableName, source = {}) {
    const form = {}
    const fields = getGenericEditFields(tableName)
    fields.forEach(field => {
        if (field.autoIncrement && editMode.value === 'add') return
        const rawValue = source[field.key]
        if (editMode.value === 'edit') {
            if (isJsonSchemaType(field.type) && rawValue !== undefined && rawValue !== null && typeof rawValue !== 'string') {
                form[field.key] = JSON.stringify(rawValue, null, 2)
            } else {
                form[field.key] = field.primaryKey ? rawValue : coerceGenericValue(field, rawValue, 'edit')
            }
            return
        }

        if (field.editor === 'switch') {
            form[field.key] = rawValue !== undefined ? !!rawValue : false
        } else if (field.editor === 'select') {
            const defaultValue = field.defaultValue !== undefined && field.defaultValue !== null && field.defaultValue !== ''
                ? field.defaultValue
                : (field.options[0]?.value ?? '')
            form[field.key] = rawValue !== undefined && rawValue !== null && rawValue !== '' ? rawValue : defaultValue
        } else if (isNumericSchemaType(field.type)) {
            form[field.key] = rawValue !== undefined && rawValue !== null && rawValue !== '' ? rawValue : (field.defaultValue !== undefined ? field.defaultValue : '')
        } else if (isJsonSchemaType(field.type) && rawValue !== undefined && rawValue !== null && typeof rawValue !== 'string') {
            form[field.key] = JSON.stringify(rawValue, null, 2)
        } else if (field.defaultValue !== undefined && field.defaultValue !== null && field.defaultValue !== '') {
            form[field.key] = field.defaultValue
        } else {
            form[field.key] = ''
        }
    })
    return form
}

function buildGenericPayload(tableName, form = {}) {
    const payload = {}
    getGenericEditFields(tableName).forEach(field => {
        if (field.autoIncrement) return
        if (field.primaryKey && editMode.value === 'edit') return
        if (editMode.value === 'edit' && form[field.key] === editInitialForm.value[field.key]) return
        const serialized = coerceGenericValue(field, form[field.key], editMode.value)
        if (serialized !== undefined) payload[field.key] = serialized
    })
    return payload
}

function onGenericBooleanChange(field, e) {
    editForm.value[field.key] = !!e.detail.value
}

function onGenericEnumChange(field, e) {
    const index = Number(e.detail.value)
    const option = field.options[index]
    editForm.value[field.key] = option ? option.value : ''
}

function shouldHideGenericPreviewField(key = '', value) {
    if (currentTable.value === 'ChatPushDevice' && key === 'token') return true
    const normalizedKey = String(key || '').toLowerCase()
    if (/(image|avatar|photo|picture|pic|base64|blob|url)$/i.test(normalizedKey)) return true
    if (normalizedKey.includes('image') || normalizedKey.includes('base64')) return true
    if (typeof value === 'string' && value.length > 180 && /^data:image\//i.test(value)) return true
    return false
}

function getGenericPreviewFields(item = {}) {
    const entries = Object.entries(item || {})
        .filter(([key, value]) => !['id', 'createdAt', 'updatedAt'].includes(key) && !shouldHideGenericPreviewField(key, value) && !getFieldImages(currentTable.value, key, value, item.type).length)
    const selected = entries.filter(([key], index) => index < 4 || genericUserIdFields.value.includes(key))
    return selected.map(([key, value]) => ({
        key,
        label: shortFieldLabels[key] || getGenericSchema().find(field => field.key === key)?.label || formatGenericFieldLabel(key),
        value: genericUserIdFields.value.includes(key) && value !== null && value !== undefined && value !== ''
            ? `${genericUserNames.value[String(value)] || '未知'} (用户ID: ${value})`
            : (typeof value === 'object' && value !== null ? JSON.stringify(value) : value)
    }))
}

function getRecordDetailFields(item = {}) {
    const timeLabels = { createdAt: '创建时间', updatedAt: '更新时间', deletedAt: '删除时间' }
    return Object.entries(item)
        .filter(([key]) => !(currentTable.value === 'ChatPushDevice' && key === 'token'))
        .map(([key, value]) => ({
            key,
            label: timeLabels[key] || shortFieldLabels[key] || getGenericSchema().find(field => field.key === key)?.label || formatGenericFieldLabel(key),
            images: getFieldImages(currentTable.value, key, value, item.type),
            value: genericUserIdFields.value.includes(key) && value !== null && value !== undefined && value !== ''
                ? `${genericUserNames.value[String(value)] || '未知'} (用户ID: ${value})`
                : value === null || value === undefined ? '未设置'
                : (typeof value === 'object' ? JSON.stringify(value, null, 2)
                    : (typeof value === 'boolean' ? (value ? '是' : '否') : String(value)))
        }))
}

function editDetailRecord() {
    const item = recordDetail.value
    recordDetail.value = null
    if (item && canEditCurrentTable()) handleEdit(item)
}

function openAiSettings() {
    uni.navigateTo({ url: '/pages-admin/service-setting' })
}

async function scrollToRelationSection(id) {
    relationScrollTarget.value = ''
    await nextTick()
    relationScrollTarget.value = id
}
function openBookingInsights(row) {
    if (row?.id != null) insight.value = { kind: 'booking', id: row.id, hidden: false }
}
function openAccountInsights(userData) {
    insight.value = { kind: 'account', id: userData.user.id, userData, hidden: false }
}
function openInsightEvidence({ name, values, range, timeField }) {
    if (!insight.value || !getTableMeta(name)) return
    const filters = Object.entries(values).map(([field, value]) => ({ field, operator: 'equals', value: String(value) }))
    if (!filters.length) return
    if (range && timeField) {
        filters.push({ field: timeField, operator: 'gte', value: range.from }, { field: timeField, operator: 'lt', value: range.to })
    }
    selectTable(name, { filters, columnsJoin: 'and', sortField: '', direction: '' })
    insight.value.hidden = true
    scrollToRelationSection('database-records')
}
function openInsightRole({ name, userId, fields }) {
    openInsightEvidence({ name, values: { [fields[0]]: userId } })
}
function openUserGraph(row) {
    if (!row?.id) return
    relationUserId.value = row.id
    relationMode.value = userPickerOrigin.value?.mode || (showingUserDrill.value ? relationMode.value : 'explore')
    initialMessageField.value = userPickerOrigin.value?.field || ''
    userPickerOrigin.value = null
    showRelations.value = true
    tablesCollapsed.value = false
    scrollToRelationSection('database-relations')
}
function chooseGraphUser(field) {
    userPickerOrigin.value = { mode: relationMode.value, field: field || '' }
    relationUserId.value = null
    showRelations.value = false
    tablesCollapsed.value = true
    selectTable('User')
    scrollToRelationSection('database-records')
}
function exitUserGraph() {
    relationUserId.value = null
    if (userDrill.value) selectTable(currentTable.value)
}
function openUserRecords({ name, userId, fields }) {
    if (!getTableMeta(name) || String(userId) !== String(relationUserId.value) || !fields?.length) return
    const filters = [...new Set(fields)].map(field => ({ field, operator: 'equals', value: String(userId) }))
    selectTable(name, { filters, columnsJoin: filters.length > 1 ? 'or' : 'and', sortField: '', direction: '' })
    scrollToRelationSection('database-records')
}
function selectTable(table, userQuery = null) {
    if (!userQuery && insight.value?.hidden) insight.value = null
    if (userDrill.value) {
        const { name, saved } = userDrill.value
        if (saved) columnQueries.value[name] = saved
        else delete columnQueries.value[name]
        userDrill.value = null
    }
    visibleSqlColumns.value = null
    availableSqlColumns.value = null
    sqlSelectAll.value = false
    recordDetail.value = null
    const tableName = typeof table === 'string' ? table : table.name
    if (userQuery) {
        userDrill.value = { name: tableName, saved: columnQueries.value[tableName],
            signature: JSON.stringify([userQuery.columnsJoin, userQuery.filters]) }
        columnQueries.value[tableName] = userQuery
        tableData.value = []
    }
    currentTable.value = tableName
    currentPage.value = 1  // 重置到第一页
    selectionMode.value = false
    selectedRecordKeys.value = []
    searchKeyword.value = ''  // 清空搜索
    startDate.value = ''  // 清空开始日期
    endDate.value = ''  // 清空结束日期
    
    // 重置所有筛选条件
    messageTypeFilterIndex.value = 0
    readStatusFilterIndex.value = 0
    withdrawStatusFilterIndex.value = 0
    senderDeletedFilterIndex.value = 0
    receiverDeletedFilterIndex.value = 0
    relationshipFilterIndex.value = 0
    muteFilterIndex.value = 0
    topFilterIndex.value = 0
    sourceFilterIndex.value = 0
    reviewFilterIndex.value = 0
    statusFilterIndex.value = 0
    binTypeFilterIndex.value = 0
    syncUpperFiltersFromColumns()
    
    showEditModal.value = false
    loadTableData()
}

// 获取当前日期 (YYYY-MM-DD)
function getCurrentDate() {
    const date = new Date()
    const year = date.getFullYear()
    const month = String(date.getMonth() + 1).padStart(2, '0')
    const day = String(date.getDate()).padStart(2, '0')
    return `${year}-${month}-${day}`
}

// 开始日期变化
function onStartDateChange(e) {
    startDate.value = e.detail.value.length === 10 ? e.detail.value + (/([ T].*)$/.exec(startDate.value)?.[1] || '') : e.detail.value
    const field = upperDateField()
    updateUpperColumnFilter(field, ['gt', 'gte'], field && startDate.value ? { field, operator: 'gte', value: startDate.value } : null)
    console.log('开始日期:', startDate.value)
    currentPage.value = 1  // 重置到第一页
    loadTableData()
}

// 结束日期变化
function onEndDateChange(e) {
    endDate.value = e.detail.value.length === 10 ? e.detail.value + (/([ T].*)$/.exec(endDate.value)?.[1] || '') : e.detail.value
    const field = upperDateField()
    updateUpperColumnFilter(field, ['lt', 'lte'], field && endDate.value ? { field, operator: 'lte', value: endDate.value } : null)
    console.log('结束日期:', endDate.value)
    currentPage.value = 1  // 重置到第一页
    loadTableData()
}

// 重置日期筛选
function resetDateFilter() {
    startDate.value = ''
    endDate.value = ''
    const field = upperDateField()
    updateUpperColumnFilter(field, ['gt', 'gte', 'lt', 'lte'], null)
    console.log('重置日期筛选')
    currentPage.value = 1  // 重置到第一页
    loadTableData()
}

// Messages表筛选方法
function onMessageTypeFilterChange(e) {
    messageTypeFilterIndex.value = Number(e.detail.value)
    setUpperColumnSelection('type', messageTypeFilterIndex.value, messageTypeFilterOptions)
    currentPage.value = 1
    loadTableData()
}

function onReadStatusFilterChange(e) {
    readStatusFilterIndex.value = Number(e.detail.value)
    setUpperColumnSelection('isRead', readStatusFilterIndex.value, readStatusFilterOptions)
    currentPage.value = 1
    loadTableData()
}

function onWithdrawStatusFilterChange(e) {
    withdrawStatusFilterIndex.value = Number(e.detail.value)
    setUpperColumnSelection('isWithdraw', withdrawStatusFilterIndex.value, withdrawStatusFilterOptions)
    currentPage.value = 1
    loadTableData()
}

function onSenderDeletedFilterChange(e) {
    senderDeletedFilterIndex.value = Number(e.detail.value)
    setUpperColumnSelection('isDeletedBySender', senderDeletedFilterIndex.value, deletedFilterOptions)
    currentPage.value = 1
    loadTableData()
}

function onReceiverDeletedFilterChange(e) {
    receiverDeletedFilterIndex.value = Number(e.detail.value)
    setUpperColumnSelection('isDeletedByReceiver', receiverDeletedFilterIndex.value, deletedFilterOptions)
    currentPage.value = 1
    loadTableData()
}

// Chat表筛选方法
function onRelationshipFilterChange(e) {
    relationshipFilterIndex.value = Number(e.detail.value)
    setUpperColumnSelection('relationship', relationshipFilterIndex.value, relationshipFilterOptions)
    currentPage.value = 1
    loadTableData()
}

function onMuteFilterChange(e) {
    muteFilterIndex.value = Number(e.detail.value)
    setUpperColumnSelection('mute', muteFilterIndex.value, muteFilterOptions)
    currentPage.value = 1
    loadTableData()
}

function onTopFilterChange(e) {
    topFilterIndex.value = Number(e.detail.value)
    setUpperColumnSelection('top', topFilterIndex.value, topFilterOptions)
    currentPage.value = 1
    loadTableData()
}

// History表筛选方法
function onSourceFilterChange(e) {
    sourceFilterIndex.value = Number(e.detail.value)
    setUpperColumnSelection('source', sourceFilterIndex.value, sourceFilterOptions)
    currentPage.value = 1
    loadTableData()
}

// Bin表筛选方法
function onReviewFilterChange(e) {
    reviewFilterIndex.value = Number(e.detail.value)
    setUpperColumnSelection('review', reviewFilterIndex.value, reviewFilterOptions)
    currentPage.value = 1
    loadTableData()
}

function onStatusFilterChange(e) {
    statusFilterIndex.value = Number(e.detail.value)
    setUpperColumnSelection('status', statusFilterIndex.value, statusFilterOptions)
    currentPage.value = 1
    loadTableData()
}

function onBinTypeFilterChange(e) {
    binTypeFilterIndex.value = Number(e.detail.value)
    setUpperColumnSelection('type', binTypeFilterIndex.value, binTypeFilterOptions)
    currentPage.value = 1
    loadTableData()
}

// 重置所有筛选条件
function resetFilters() {
    columnQueries.value = { ...columnQueries.value, [currentTable.value]: { filters: [], sortField: '', direction: '' } }
    // 重置日期
    startDate.value = ''
    endDate.value = ''
    
    // 重置Messages表筛选
    messageTypeFilterIndex.value = 0
    readStatusFilterIndex.value = 0
    withdrawStatusFilterIndex.value = 0
    senderDeletedFilterIndex.value = 0
    receiverDeletedFilterIndex.value = 0
    
    // 重置Chat表筛选
    relationshipFilterIndex.value = 0
    muteFilterIndex.value = 0
    topFilterIndex.value = 0
    
    // 重置History表筛选
    sourceFilterIndex.value = 0
    
    // 重置Bin表筛选
    reviewFilterIndex.value = 0
    statusFilterIndex.value = 0
    binTypeFilterIndex.value = 0
    
    currentPage.value = 1
    loadTableData()
}

// 获取搜索占位符
function getSearchPlaceholder() {
    const placeholders = {
        'User': '搜索用户名',
        'Device': '搜索设备名称、描述',
        'UserDevice': '搜索用户名、设备名称、描述',
        'History': '搜索用户名、垃圾种类',
        'Message': '搜索消息内容',
        'Chat': '搜索用户名'
    }
    return placeholders[currentTable.value] || '搜索...'
}

// 搜索输入处理(防抖)
function handleSearchInput(e) {
    // uni-app input 事件需要从 e.detail.value 获取值
    searchKeyword.value = e.detail.value

    if (searchTimer.value) {
        clearTimeout(searchTimer.value)
    }
    searchTimer.value = setTimeout(() => {
        console.log('执行搜索，关键词:', searchKeyword.value)
        currentPage.value = 1  // 重置到第一页
        loadTableData()
    }, 500)  // 500ms 防抖
}

// 搜索按钮点击
function handleSearch() {
    currentPage.value = 1  // 重置到第一页
    loadTableData()
}

// 清空搜索
function clearSearch() {
    searchKeyword.value = ''
    currentPage.value = 1  // 重置到第一页
    loadTableData()
}

let tableLoadRequestId = 0
let tableLoadingRequestId = 0
async function loadTableData({ keepRowsOnNetworkFailure = false } = {}) {
    if (searchTimer.value) { clearTimeout(searchTimer.value); searchTimer.value = null }
    const requestId = ++tableLoadRequestId
    returnToTable({ restoreTable: false })
    selectedRecordKeys.value = []
    if (!keepRowsOnNetworkFailure) {
        genericUserIdFields.value = []
        genericUserNames.value = {}
    }
    try {
        uni.showLoading({ title: '加载中...', mask: true })
        tableLoadingRequestId = requestId

        if (!currentTable.value) {
            tableData.value = []
            totalCount.value = 0
            totalPages.value = 0
            return false
        }

        // 构建分页参数
        const params = {
            page: currentPage.value,
            pageSize: pageSize.value,
            includeSql: '1'
        }
        const columnQuery = currentColumnQuery.value
        if (columnQuery.filters?.length) params.columnFilters = JSON.stringify(columnQuery.filters)
        if (columnQuery.columnsJoin === 'or') params.columnJoin = 'or'
        if (columnQuery.sortField) {
            params.columnSort = columnQuery.sortField
            params.columnDirection = columnQuery.direction
        }

        // 添加搜索关键词
        if (searchKeyword.value.trim()) {
            params.keyword = searchKeyword.value.trim()
        }

        // 添加时间筛选参数
        if (startDate.value) {
            params.startDate = startDate.value
        }
        if (endDate.value) {
            params.endDate = endDate.value
        }

        // 根据当前表添加特定筛选参数
        if (currentTable.value === 'Message') {
            // Messages表筛选
            const typeFilter = messageTypeFilterOptions.value[messageTypeFilterIndex.value]
            if (typeFilter.value !== null) {
                params.type = typeFilter.value
            }
            const readFilter = readStatusFilterOptions.value[readStatusFilterIndex.value]
            if (readFilter.value !== null) {
                params.isRead = readFilter.value
            }
            const withdrawFilter = withdrawStatusFilterOptions.value[withdrawStatusFilterIndex.value]
            if (withdrawFilter.value !== null) {
                params.isWithdraw = withdrawFilter.value
            }
            const senderDeletedFilter = deletedFilterOptions.value[senderDeletedFilterIndex.value]
            if (senderDeletedFilter.value !== null) {
                params.senderDeleted = senderDeletedFilter.value
            }
            const receiverDeletedFilter = deletedFilterOptions.value[receiverDeletedFilterIndex.value]
            if (receiverDeletedFilter.value !== null) {
                params.receiverDeleted = receiverDeletedFilter.value
            }
        } else if (currentTable.value === 'Chat') {
            // Chat表筛选
            const relationshipFilter = relationshipFilterOptions.value[relationshipFilterIndex.value]
            if (relationshipFilter.value !== null) {
                params.relationship = relationshipFilter.value
            }
            const muteFilter = muteFilterOptions.value[muteFilterIndex.value]
            if (muteFilter.value !== null) {
                params.mute = muteFilter.value
            }
            const topFilter = topFilterOptions.value[topFilterIndex.value]
            if (topFilter.value !== null) {
                params.top = topFilter.value
            }
        } else if (currentTable.value === 'History') {
            // History表筛选
            params.includeImage = false
            const sourceFilter = sourceFilterOptions.value[sourceFilterIndex.value]
            if (sourceFilter.value !== null) {
                params.source = sourceFilter.value
            }
        } else if (currentTable.value === 'Device') {
            // Bin表筛选
            const reviewFilter = reviewFilterOptions.value[reviewFilterIndex.value]
            if (reviewFilter.value !== null) {
                params.review = reviewFilter.value
            }
            const statusFilter = statusFilterOptions.value[statusFilterIndex.value]
            if (statusFilter.value !== null) {
                params.status = statusFilter.value
            }
            const typeFilter = binTypeFilterOptions.value[binTypeFilterIndex.value]
            if (typeFilter.value !== null) {
                params.type = typeFilter.value
            }
        }

        // Upper controls mirror column filters. Reapplying them as top-level
        // AND conditions would silently narrow a cross-column OR expression.
        stripMirroredUpperFilters(params, columnQuery, upperDateField())

        if (!isSpecialTable(currentTable.value)) {
            const response = await getGenericTableList(currentTable.value, params)
            if (requestId !== tableLoadRequestId) return false
            if (response && response.code === 0) {
                sqlResult.value = null
                listSql.value = response.data.listSql || ''
                referenceKeyword.value = params.keyword || ''
                listSqlRevision.value++
                genericUserIdFields.value = Array.isArray(response.data.userIdFields) ? response.data.userIdFields : []
                genericUserNames.value = response.data.userNames || {}
                tableData.value = currentTable.value === 'UserCost'
                    ? (response.data.list || []).map(withUserCostTotal) : (response.data.list || [])
                totalCount.value = response.data.total || 0
                totalPages.value = Math.ceil(totalCount.value / pageSize.value)
                if (Array.isArray(response.data.schema) && response.data.schema.length) {
                    tableSchemas.value[currentTable.value] = normalizeSchemaLabels(response.data.schema)
                }
                const table = tables.value.find(t => t.name === currentTable.value)
                if (table) {
                    table.count = totalCount.value
                }
                return true
            } else {
                uni.showToast({
                    title: response?.msg || '加载失败',
                    icon: 'none'
                })
                tableData.value = []
                totalCount.value = 0
                totalPages.value = 0
                return false
            }
        }


        let response
        switch (currentTable.value) {
            case 'User':
                response = await getUsersList(params)
                break
            case 'Device':
                response = await getDevicesList(params)
                break
            case 'UserDevice':
                response = await getUserDevicesList(params)
                break
            case 'History':
                response = await getHistoryList(params)
                break
            case 'Message':
                response = await getMessagesList(params)
                break
            case 'Chat':
                response = await getChatList(params)
                break
        }

        if (requestId !== tableLoadRequestId) return false
        if (response && response.code === 0) {
            sqlResult.value = null
            listSql.value = response.data.listSql || ''
            referenceKeyword.value = params.keyword || ''
            listSqlRevision.value++
            tableData.value = response.data.list || []
            totalCount.value = response.data.total || 0
            totalPages.value = Math.ceil(totalCount.value / pageSize.value)

            // 更新计数
            const table = tables.value.find(t => t.name === currentTable.value)
            if (table) {
                table.count = totalCount.value
            }
            return true
        } else {
            uni.showToast({
                title: response?.msg || '加载失败',
                icon: 'none'
            })
            tableData.value = []
            totalCount.value = 0
            totalPages.value = 0
            return false
        }
    } catch (error) {
        if (requestId !== tableLoadRequestId) return false
        console.error('加载数据失败:', error)
        uni.showToast({
            title: '加载失败：' + (error.msg || error.message || '网络错误'),
            icon: 'none'
        })
        if (keepRowsOnNetworkFailure && error?.networkUnavailable) return false
        if(error.msg&&error.msg.includes('登录')) {
            setTimeout(() => {
                uni.setStorageSync('autoLogin', false)
                uni.reLaunch({
                    url: '/pages/index/index'
                })
            }, 1000)
        } else if (error.msg&&error.msg.includes('权限')) {
            setTimeout(() => {
                goBack()
            }, 1000)
        }
        tableData.value = []
        totalCount.value = 0
        totalPages.value = 0
        return false
    } finally {
        if (requestId === tableLoadingRequestId) { tableLoadingRequestId = 0; uni.hideLoading() }
    }
}

async function handleRefresh() {
    if (isRefreshing.value) return
    // #ifdef APP-PLUS
    if (appOfflineSession.unavailable) {
        uni.showToast({ title: '当前离线，联网后可刷新', icon: 'none' })
        return
    }
    // #endif

    isRefreshing.value = true

    try {
        const success = await loadTableData({
            // #ifdef APP-PLUS
            keepRowsOnNetworkFailure: true
            // #endif
        })
        if (!success) return
        lastUpdateTime.value = Date.now()
        uni.showToast({ title: '刷新完成', icon: 'success' })
    } catch (error) {
        console.error('刷新失败:', error)
    } finally {
        isRefreshing.value = false
    }
}

// 分页方法
function handlePageChange(page) {
    if (page < 1 || page > totalPages.value) return
    currentPage.value = page
    loadTableData()
}

function handleGoToPage() {
    const targetPage = Number(pageJumpInput.value)
    if (!Number.isInteger(targetPage) || targetPage < 1 || targetPage > totalPages.value) {
        uni.showToast({ title: `请输入1至${totalPages.value}之间的页码`, icon: 'none' })
        return
    }
    pageJumpInput.value = ''
    handlePageChange(targetPage)
}

function handlePageSizeChange(event) {
    const selectedPageSize = pageSizeOptions[Number(event?.detail?.value)]
    if (!selectedPageSize || selectedPageSize === pageSize.value) return
    pageSize.value = selectedPageSize
    currentPage.value = 1
    loadTableData()
}

function handlePrevPage() {
    if (currentPage.value > 1) {
        handlePageChange(currentPage.value - 1)
    }
}

function handleNextPage() {
    if (currentPage.value < totalPages.value) {
        handlePageChange(currentPage.value + 1)
    }
}

function getSelectionKey(item) {
    if (currentTable.value === 'Chat') return JSON.stringify([item.userId, item.otherId])
    if (currentTable.value === 'UserDevice') return JSON.stringify([item.userId, item.deviceId])
    const primaryKeys = getGenericSchema(currentTable.value).filter(field => field.primaryKey).map(field => field.key)
    return primaryKeys.length > 1 ? JSON.stringify(primaryKeys.map(key => item[key])) : String(getTableRowId(item))
}

function isRecordSelected(item) {
    return selectedRecordKeys.value.includes(getSelectionKey(item))
}

let selectionAnchor = null
let shiftClick = false
// #ifdef H5
// uni-app normalizes click events and drops keyboard modifiers; capture the native click first.
function trackSelectionClick(event) { shiftClick = !!event.shiftKey }
onMounted(() => window.addEventListener('click', trackSelectionClick, true))
onUnmounted(() => window.removeEventListener('click', trackSelectionClick, true))
// #endif
// A range is meaningful only for the current set and order of displayed rows.
watch(() => [tableData.value, sqlResult.value, currentTable.value], () => { selectionAnchor = null })

// 卡片操作按钮：竖排不增加卡片高度时优先竖排，放不下才横排
const actionsVertical = ref([])
let actionLayoutTimer = 0
function actionButtonCount() {
    if (!(canEditCurrentTable() || !isSpecialTable(currentTable.value))) return 0
    return (currentTable.value === 'User' ? 1 : 0)
        + (!canEditCurrentTable() && !isSpecialTable(currentTable.value) ? 1 : 0)
        + (canEditCurrentTable() ? 2 : 0)
}
function updateActionLayout() {
    actionLayoutTimer = 0
    const rows = tableData.value || []
    const count = actionButtonCount()
    if (databaseView.value !== 'card' || !rows.length || !count) { actionsVertical.value = []; return }
    const width = Number((typeof uni.getWindowInfo === 'function' ? uni.getWindowInfo() : uni.getSystemInfoSync())?.windowWidth) || 375
    const rpx = width / 750
    const needed = (count * 44 + (count - 1) * 6) * rpx
    // 注意：不能测 .data-id-column —— 它被 stretch 拉到整行高，会把"竖排撑高"的行高
    // 反馈成"竖排放得下"，导致误判后一直竖排；只测不会被拉伸的 .id-badge / .data-content-inner
    uni.createSelectorQuery()
        .selectAll('.data-content-inner').boundingClientRect()
        .selectAll('.id-badge').boundingClientRect()
        .exec(([contents, badges]) => {
            if (!Array.isArray(contents) || contents.length !== rows.length) return
            // 卡片内容区高度 = max(内容、ID列(徽章+内边距)、min-height 去掉 padding)
            actionsVertical.value = rows.map((_, index) =>
                Math.max(contents[index]?.height || 0, (badges?.[index]?.height || 0) + 16 * rpx, 58 * rpx) >= needed - 1)
        })
}
function scheduleActionLayout() {
    if (actionLayoutTimer) clearTimeout(actionLayoutTimer)
    actionLayoutTimer = setTimeout(() => { nextTick(updateActionLayout) }, 60)
}
watch(() => [tableData.value, currentTable.value, databaseView.value], scheduleActionLayout)
// #ifdef H5
onMounted(() => window.addEventListener('resize', scheduleActionLayout))
onUnmounted(() => window.removeEventListener('resize', scheduleActionLayout))
// #endif
function toggleRecordSelection(item, event) {
    const key = getSelectionKey(item)
    const rows = sqlResult.value ? sqlGridRows.value : tableData.value
    const targetIndex = rows.findIndex(row => getSelectionKey(row) === key)
    const anchorIndex = selectionAnchor === null ? -1 : rows.findIndex(row => getSelectionKey(row) === selectionAnchor)
    if ((event?.shiftKey || event?.nativeEvent?.shiftKey || shiftClick) && anchorIndex >= 0 && targetIndex >= 0) {
        const from = Math.min(anchorIndex, targetIndex), to = Math.max(anchorIndex, targetIndex)
        const range = rows.slice(from, to + 1).map(getSelectionKey)
        const selected = new Set(selectedRecordKeys.value)
        // The previous click may itself have toggled the anchor off.
        const remaining = range.filter(rangeKey => rangeKey !== selectionAnchor)
        if ((remaining.length ? remaining : range).every(rangeKey => selected.has(rangeKey))) {
            const rangeKeys = new Set(range)
            selectedRecordKeys.value = selectedRecordKeys.value.filter(selectedKey => !rangeKeys.has(selectedKey))
        } else {
            selectedRecordKeys.value = [...new Set([...selectedRecordKeys.value, ...range])]
        }
    } else {
        selectedRecordKeys.value = isRecordSelected(item)
            ? selectedRecordKeys.value.filter(selectedKey => selectedKey !== key)
            : [...selectedRecordKeys.value, key]
    }
    selectionAnchor = key
}

function handleDataItemClick(item, event) {
    if (selectionMode.value) toggleRecordSelection(item, event)
}

function enterSelectionMode() {
    selectionAnchor = null
    if (!canEditCurrentTable()) return
    selectionMode.value = true
    selectedRecordKeys.value = []
}

function exitSelectionMode() {
    selectionAnchor = null
    selectionMode.value = false
    selectedRecordKeys.value = []
}

function toggleSelectCurrentPage() {
    selectionAnchor = null
    const rows = sqlResult.value ? sqlGridRows.value : tableData.value
    if (rows.length && selectedRecordKeys.value.length === rows.length) {
        selectedRecordKeys.value = []
        return
    }
    selectedRecordKeys.value = rows.map(item => getSelectionKey(item))
}

function getSelectedRecords() {
    const selected = new Set(selectedRecordKeys.value)
    return (sqlResult.value ? sqlGridRows.value : tableData.value).filter(item => selected.has(getSelectionKey(item)))
}

function getBatchRecordKey(item, table) {
    if (table === 'UserDevice') return { userId: item.userId, deviceId: item.deviceId }
    if (table === 'Chat') return { userId: item.userId, otherId: item.otherId }
    const primaryKeys = getGenericSchema(table).filter(field => field.primaryKey).map(field => field.key)
    if (primaryKeys.length > 1) return Object.fromEntries(primaryKeys.map(key => [key, item[key]]))
    return getGenericRecordKey(item, table)
}

function makeBulkField(key, label, type = 'STRING', options = []) {
    const editor = type === 'BOOLEAN' ? 'switch' : (type === 'ENUM' ? 'select' : 'input')
    return { key, label, type, editor, options, inputType: isNumericSchemaType(type) ? 'digit' : 'text' }
}

function getBulkEditableFields() {
    const selectOptions = (values, labels = {}) => values.map(value => ({ label: labels[value] || String(value), value }))
    const fieldsByTable = {
        User: [makeBulkField('points', '积分', 'INTEGER')],
        Device: [
            makeBulkField('name', '名称'),
            makeBulkField('describe', '描述', 'TEXT'),
            makeBulkField('type', '设备类型', 'ENUM', selectOptions(binTypes, binTypeLabels)),
            makeBulkField('review', '审核状态', 'BOOLEAN'),
            makeBulkField('status', '在线状态', 'ENUM', selectOptions(['online', 'offline']))
        ],
        UserDevice: [
            makeBulkField('connectedAt', '连接时间', 'DATE'),
            makeBulkField('lastActiveAt', '最后活跃时间', 'DATE')
        ],
        History: [
            makeBulkField('category', '垃圾类别', 'ENUM', selectOptions(categories)),
            makeBulkField('confidence', '识别置信度', 'FLOAT'),
            makeBulkField('source', '来源', 'ENUM', selectOptions(sources, sourceLabels))
        ],
        Message: [
            makeBulkField('type', '消息类型', 'ENUM', selectOptions(messageTypes, messageTypeLabels)),
            makeBulkField('content', '消息内容', 'TEXT'),
            makeBulkField('isRead', '已读状态', 'BOOLEAN'),
            makeBulkField('isWithdraw', '撤回状态', 'BOOLEAN'),
            makeBulkField('isDeletedBySender', '发送者删除状态', 'BOOLEAN'),
            makeBulkField('isDeletedByReceiver', '接收者删除状态', 'BOOLEAN')
        ],
        Chat: [
            makeBulkField('relationship', '关系类型', 'ENUM', selectOptions(chatRelationships, chatRelationshipLabels)),
            makeBulkField('note', '备注', 'STRING'),
            makeBulkField('mute', '免打扰', 'BOOLEAN'),
            makeBulkField('top', '置顶', 'BOOLEAN'),
            makeBulkField('latestContentId', '最新消息ID', 'INTEGER')
        ]
    }
    const table = currentTable.value
    const existing = fieldsByTable[table] || []
    // Special endpoints only accept their declared fields; retain their tailored editors.
    const extraSpecialFields = {
        User: ['nickname', 'bio', 'email', 'location'],
        History: ['userId', 'userDeleted', 'userDeletedAt', 'resultDetail', 'communityNorm', 'communityDistrict'],
        Message: ['senderId', 'receiverId', 'refId'],
        Device: [], UserDevice: [], Chat: []
    }
    const special = Object.prototype.hasOwnProperty.call(extraSpecialFields, table)
    const existingKeys = new Set(existing.map(field => field.key))
    const sensitiveField = /(password|passwd|secret|token|salt|hash|credential|image|avatar|photo|blob)/i
    const additional = getGenericSchema(table)
        .filter(field => !existingKeys.has(field.key))
        .filter(field => !special || extraSpecialFields[table].includes(field.key))
        .filter(field => !field.primaryKey && !field.autoIncrement && !field.unique && !field.generated && !field.readOnly)
        .filter(field => !['createdAt', 'updatedAt', 'deletedAt'].includes(field.key))
        .filter(field => !(table === 'UserIdentity' && ['userId', 'evidenceAttemptId', 'maskedName', 'maskedNumber'].includes(field.key)))
        .filter(field => !sensitiveField.test(String(field.key || '')))
        .filter(field => !['BLOB', 'BINARY', 'VARBINARY'].includes(String(field.type || '').toUpperCase()))
        .map(field => {
            const type = String(field.type || 'STRING').toUpperCase()
            const result = makeBulkField(field.key, field.label || formatGenericFieldLabel(field.key), type,
                type === 'ENUM' ? selectOptions(field.values || []) : [])
            if (isTextSchemaType(type) || isJsonSchemaType(type)) result.editor = 'textarea'
            return { ...field, ...result, placeholder: isJsonSchemaType(type) ? '请输入 JSON' : undefined }
        })
    return [...existing, ...additional]
}

function openBulkEdit() {
    if (!canEditCurrentTable()) return
    if (!selectedRecordKeys.value.length) return
    bulkEditFields.value = getBulkEditableFields()
    if (!bulkEditFields.value.length) {
        uni.showToast({ title: '当前数据表没有可批量编辑的安全字段', icon: 'none' })
        return
    }
    bulkEditFieldLabels.value = bulkEditFields.value.map(field => field.label)
    bulkEditFieldIndex.value = 0
    selectedBulkField.value = bulkEditFields.value[0]
    bulkEditOptionIndex.value = 0
    bulkEditValue.value = ''
    bulkEditBoolean.value = false
    showBulkEditModal.value = true
}

function closeBulkEdit() {
    showBulkEditModal.value = false
}

function onBulkEditFieldChange(event) {
    const index = Number(event?.detail?.value)
    selectedBulkField.value = bulkEditFields.value[index] || null
    bulkEditFieldIndex.value = index
    bulkEditOptionIndex.value = 0
    bulkEditValue.value = ''
    bulkEditBoolean.value = false
}

function onBulkEditValueChange(event) {
    bulkEditOptionIndex.value = Number(event?.detail?.value) || 0
}

function handleAdd() {
    if (!canEditCurrentTable()) return
    imageRawFields.value = {}
    historyDetailLoadFailed.value = false
    historyImageRequestId += 1
    historyImageLoading.value = false
    editMode.value = 'add'
    if (!isSpecialTable(currentTable.value)) {
        editForm.value = buildGenericEditForm(currentTable.value, {})
        showEditModal.value = true
        return
    }

    // 根据不同表设置默认值
    if (currentTable.value === 'User') {
        editForm.value = { username: '', password: '', avatar: '', nickname: '', bio: '', email: '', location: '', points: 0 }
    } else if (currentTable.value === 'Device') {
        editForm.value = {
            name: '',
            describe: '',
            type: 'normal',
            imagePath: '',
            longitude: '',
            latitude: '',
            review: false,
            status: 'offline'
        }
    } else if (currentTable.value === 'UserDevice') {
        editForm.value = { userId: '', deviceId: '' }
    } else if (currentTable.value === 'History') {
        editForm.value = { userId: '', category: '可回收垃圾', imageUrl: '', upcyclingImage: '', resultDetail: '', confidence: '', source: 'online', userDeleted: false, userDeletedAt: '' }
    } else if (currentTable.value === 'Message') {
        editForm.value = { 
            senderId: '', 
            receiverId: '', 
            type: 'text', 
            content: '', 
            refId: '',
            isRead: false, 
            isWithdraw: false, 
            isDeletedBySender: false, 
            isDeletedByReceiver: false 
        }
    } else if (currentTable.value === 'Chat') {
        editForm.value = { userId: '', otherId: '', relationship: 'friend', note: '', mute: false, top: false, latestContentId: '' }
    }

    showEditModal.value = true
}

function handleEdit(item) {
    identityEvidenceRequestId += 1
    identityEvidence.value = null
    identityEvidenceLoading.value = false
    identityEvidenceSaving.value = false
    identityEvidenceOriginalPhoto = ''
    if (!canEditCurrentTable()) return
    imageRawFields.value = {}
    historyImageRequestId += 1
    historyImageLoading.value = false
    editMode.value = 'edit'
    if (!isSpecialTable(currentTable.value)) {
        editForm.value = buildGenericEditForm(currentTable.value, item || {})
        editInitialForm.value = { ...editForm.value }
        showEditModal.value = true
        return
    }
    editForm.value = { ...item }
    editInitialForm.value = { ...item }
    historyDetailLoadFailed.value = false
    if (currentTable.value === 'History') {
        editForm.value.imageUrl = undefined
        editForm.value.upcyclingImage = undefined
        editForm.value.resultDetail = undefined
        const requestId = historyImageRequestId
        historyImageLoading.value = true
        getAdminHistoryImage(item.id).then(response => {
            if (requestId !== historyImageRequestId || editForm.value.id !== item.id) return
            if (response?.code !== 0) throw new Error(response?.msg || '加载失败')
            const detail = response.data || {}
            editForm.value.imageUrl = detail.imageUrl || ''
            editForm.value.upcyclingImage = detail.upcyclingImage || ''
            editForm.value.resultDetail = detail.resultDetail == null ? '' : (typeof detail.resultDetail === 'string' ? detail.resultDetail : JSON.stringify(detail.resultDetail, null, 2))
            editInitialForm.value = { ...editInitialForm.value, imageUrl: editForm.value.imageUrl, upcyclingImage: editForm.value.upcyclingImage, resultDetail: editForm.value.resultDetail }
        }).catch(error => {
            if (requestId !== historyImageRequestId) return
            historyDetailLoadFailed.value = true
            uni.showToast({ title: error?.message || '记录详情加载失败', icon: 'none' })
        }).finally(() => {
            if (requestId === historyImageRequestId) historyImageLoading.value = false
        })
    }
    showEditModal.value = true
}

async function deleteDatabaseRecord(item) {
    if (!isSpecialTable(currentTable.value)) {
        const targetId = getGenericRecordKey(item, currentTable.value)
        return deleteGenericTableRecord(currentTable.value, targetId)
    }

    switch (currentTable.value) {
        case 'User': return deleteUser(item.id)
        case 'Device': return deleteDevice(item.id)
        case 'UserDevice': return deleteUserDevice(item.userId, item.deviceId)
        case 'History': return deleteHistory(item.id)
        case 'Message': return deleteMessage(item.id)
        case 'Chat': return deleteChat(item.userId, item.otherId)
        default: throw new Error('当前数据表不支持删除')
    }
}

async function handleDelete(item) {
    if (!canEditCurrentTable()) return
    showAppModal(page, {
        title: '确认删除',
        content: currentTable.value === 'BookingOrder' ? '订单及关联的照片、事件、聊天绑定、通知和投递记录将被删除，聊天消息保留。已发送的推送无法撤回，进行中的预约会中断。确定删除吗？' : currentTable.value === 'User' ? '删除账号将同时删除其收发的私聊消息（包括对方的记录）和群内发言。担任群主的群优先转给管理员，其次转给普通成员；没有其他成员的群将被删除。确定继续吗？' : currentTable.value === 'ShopProduct' ? '商品将被删除，关联订单会保留并转至不可购买的占位商品。确定继续吗？' : '确定要删除这条记录吗？',
        confirmText: '删除',
        cancelText: '取消',
        confirmColor: '#ef4444',
        success: async (res) => {
            if (res.confirm) {
                try {
                    uni.showLoading({ title: '删除中...' })

                    const response = await deleteDatabaseRecord(item)

                    if (response && response.code === 0) {
                        uni.showToast({ title: '删除成功', icon: 'success' })
                        // 重新加载数据
                        await refreshAfterMutation()
                    } else {
                        uni.showToast({
                            title: response?.msg || '删除失败',
                            icon: 'none'
                        })
                    }
                } catch (error) {
                    console.error('删除失败:', error)
                    uni.showToast({
                        title: '删除失败：' + (error.message || '网络错误'),
                        icon: 'none'
                    })
                } finally {
                    uni.hideLoading()
                }
            }
        }
    })
}

function handleBulkDelete() {
    if (!canEditCurrentTable()) return
    const records = getSelectedRecords()
    if (!records.length) return
    showAppModal(page, {
        title: '确认批量删除',
        content: currentTable.value === 'BookingOrder' ? `确定删除选中的 ${records.length} 条预约吗？关联照片、事件、聊天绑定、通知和投递记录也会删除，聊天消息保留；已发送的推送无法撤回。` : currentTable.value === 'User' ? `确定删除选中的 ${records.length} 个账号吗？其收发的私聊消息（包括对方的记录）和群内发言也将删除。群主的群优先转给管理员，其次转给普通成员；没有其他成员的群将被删除。` : currentTable.value === 'ShopProduct' ? `确定删除选中的 ${records.length} 件商品吗？关联订单会保留并转至不可购买的占位商品。` : `确定删除当前页选中的 ${records.length} 条记录吗？此操作无法撤销。`,
        confirmText: '批量删除',
        cancelText: '取消',
        confirmColor: '#ef4444',
        success: async result => {
            if (!result.confirm) return
            uni.showLoading({ title: '批量删除中…', mask: true })
            let succeeded = 0
            let failed = 0
            try {
                const table = currentTable.value
                const keys = records.map(item => getBatchRecordKey(item, table))
                const response = await batchDatabaseRecords(table, 'delete', keys, {})
                if (response?.code !== 0) throw new Error(response?.msg || '批量操作失败')
                succeeded = response.data?.succeeded || 0
                failed = response.data?.failed || 0
            } catch (error) {
                uni.showToast({ title: error?.message || '批量操作失败', icon: 'none' })
                return
            } finally {
                uni.hideLoading()
            }
            exitSelectionMode()
            await refreshAfterMutation()
            uni.showToast({
                title: failed ? `删除${succeeded}条，失败${failed}条` : `成功删除${succeeded}条`,
                icon: failed ? 'none' : 'success',
                duration: 2500
            })
        }
    })
}

async function updateDatabaseRecord(item, data, tableName = currentTable.value) {
    if (!isSpecialTable(tableName)) {
        const targetId = getGenericRecordKey(item, tableName)
        return updateGenericTableRecord(tableName, targetId, data)
    }

    switch (tableName) {
        case 'User': return updateUser(item.id, data)
        case 'Device': return updateDevice(item.id, data)
        case 'UserDevice': return updateUserDevice(item.userId, item.deviceId, data)
        case 'History': return updateHistory(item.id, data)
        case 'Message': return updateMessage(item.id, data)
        case 'Chat': return updateChat(item.userId, item.otherId, data)
        default: throw new Error('当前数据表不支持批量编辑')
    }
}

function confirmBulkEdit() {
    const records = getSelectedRecords()
    const field = selectedBulkField.value
    if (!records.length || !field) return

    let value
    if (field.editor === 'switch') {
        value = bulkEditBoolean.value
    } else if (field.editor === 'select') {
        value = field.options[bulkEditOptionIndex.value]?.value
        if (value === undefined) {
            uni.showToast({ title: '请选择要设置的值', icon: 'none' })
            return
        }
    } else if (isJsonSchemaType(field.type)) {
        try { value = JSON.parse(bulkEditValue.value) }
        catch (_) { uni.showToast({ title: '请输入有效的 JSON', icon: 'none' }); return }
    } else if (String(field.type).toUpperCase() === 'BIGINT') {
        if (!/^-?\d+$/.test(bulkEditValue.value.trim())) {
            uni.showToast({ title: `请输入有效的${field.label}`, icon: 'none' }); return
        }
        value = bulkEditValue.value.trim()
    } else if (isNumericSchemaType(field.type)) {
        if (bulkEditValue.value.trim() === '' || !Number.isFinite(Number(bulkEditValue.value))) {
            uni.showToast({ title: `请输入有效的${field.label}`, icon: 'none' })
            return
        }
        value = Number(bulkEditValue.value)
    } else {
        value = bulkEditValue.value
    }

    const payload = { [field.key]: value }
    showAppModal(page, {
        title: '确认批量编辑',
        content: `将选中的 ${records.length} 条记录的“${field.label}”统一修改，是否继续？`,
        confirmText: '确认修改',
        cancelText: '取消',
        success: async result => {
            if (!result.confirm) return
            closeBulkEdit()
            uni.showLoading({ title: '批量更新中…', mask: true })
            let succeeded = 0
            let failed = 0
            try {
                const table = currentTable.value
                const keys = records.map(item => getBatchRecordKey(item, table))
                const response = await batchDatabaseRecords(table, 'update', keys, payload)
                if (response?.code !== 0) throw new Error(response?.msg || '批量操作失败')
                succeeded = response.data?.succeeded || 0
                failed = response.data?.failed || 0
            } catch (error) {
                uni.showToast({ title: error?.message || '批量操作失败', icon: 'none' })
                return
            } finally {
                uni.hideLoading()
            }
            exitSelectionMode()
            await refreshAfterMutation()
            uni.showToast({
                title: failed ? `更新${succeeded}条，失败${failed}条` : `成功更新${succeeded}条`,
                icon: failed ? 'none' : 'success',
                duration: 2500
            })
        }
    })
}

async function handleSave() {
    if (!canEditCurrentTable()) return
    if (imageProcessing.value || historyImageLoading.value) return
    if (!isSpecialTable(currentTable.value)) {
        try {
            uni.showLoading({ title: '保存中...' })
            const parsed = buildGenericPayload(currentTable.value, editForm.value || {})
            let response
            if (editMode.value === 'add') {
                response = await createGenericTableRecord(currentTable.value, parsed)
            } else {
                const targetId = getGenericRecordKey(editForm.value || {}, currentTable.value)
                if (targetId === undefined || targetId === null || targetId === '') {
                    uni.showToast({ title: '缺少主键ID', icon: 'none' })
                    return
                }
                response = await updateGenericTableRecord(currentTable.value, targetId, parsed)
            }
            if (response && response.code === 0) {
                uni.showToast({ title: '保存成功', icon: 'success' })
                closeEditModal()
                await refreshAfterMutation()
            } else {
                uni.showToast({
                    title: response?.msg || '保存失败',
                    icon: 'none'
                })
            }
        } catch (error) {
            console.error('保存失败:', error)
            uni.showToast({
                title: '保存失败：' + (error.message || 'JSON 格式错误'),
                icon: 'none'
            })
        } finally {
            uni.hideLoading()
        }
        return
    }

    // 简单验证
    if (currentTable.value === 'User') {
        if (!editForm.value.username) {
            uni.showToast({ title: '请输入用户名', icon: 'none' })
            return
        }
        if (editMode.value === 'add' && !editForm.value.password) {
            uni.showToast({ title: '请输入密码', icon: 'none' })
            return
        }
    } else if (currentTable.value === 'Device') {
        if (!editForm.value.name || !editForm.value.type) {
            uni.showToast({ title: '请填写必填项', icon: 'none' })
            return
        }
    } else if (currentTable.value === 'UserDevice') {
        if (!editForm.value.userId || !editForm.value.deviceId) {
            uni.showToast({ title: '请填写必填项', icon: 'none' })
            return
        }
    } else if (currentTable.value === 'History') {
        if (!editForm.value.userId || !editForm.value.category) {
            uni.showToast({ title: '请填写必填项', icon: 'none' })
            return
        }
    } else if (currentTable.value === 'Message') {
        if (!editForm.value.senderId || !editForm.value.receiverId || !editForm.value.type) {
            uni.showToast({ title: '请填写必填项', icon: 'none' })
            return
        }
    } else if (currentTable.value === 'Chat') {
        if (!editForm.value.userId || !editForm.value.otherId) {
            uni.showToast({ title: '请填写必填项', icon: 'none' })
            return
        }
    }

    try {
        uni.showLoading({ title: '保存中...' })

        let response
        const data = { ...editForm.value }

        // 类型转换
        if (currentTable.value === 'User') {
            data.points = Number(data.points) || 0
            delete data.phone
            delete data.phoneVerified
            delete data.phoneVerifiedAt
            delete data.community
            delete data.communityCode
            delete data.communityDistrict
            if (editMode.value === 'edit' && data.avatar === editInitialForm.value.avatar) delete data.avatar
            if (!data.password) delete data.password
        } else if (currentTable.value === 'Device') {
            data.latitude = data.latitude ? Number(data.latitude) : null
            data.longitude = data.longitude ? Number(data.longitude) : null
            // 过滤掉不应该发送的敏感字段，避免设备token被误传导致后端身份验证混淆
            delete data.token
            delete data.device_token
            delete data.deviceToken
        } else if (currentTable.value === 'UserDevice') {
            data.userId = Number(data.userId)
            data.deviceId = Number(data.deviceId)
        } else if (currentTable.value === 'History') {
            data.userId = Number(data.userId)
            data.confidence = data.confidence === '' || data.confidence == null ? null : Number(data.confidence)
            if (data.confidence !== null && (!Number.isFinite(data.confidence) || data.confidence < 0 || data.confidence > 1)) throw new Error('识别置信度应为0到1之间的数字')
            delete data.hasImage
            for (const key of ['imageUrl', 'upcyclingImage', 'resultDetail']) {
                if (data[key] === undefined || (editMode.value === 'edit' && data[key] === editInitialForm.value[key])) delete data[key]
            }
            if ('resultDetail' in data) {
                if (!data.resultDetail.trim()) data.resultDetail = null
                else {
                    let parsedDetail
                    try { parsedDetail = JSON.parse(data.resultDetail) } catch { throw new Error('识别结果不是有效的JSON') }
                    if (!parsedDetail || typeof parsedDetail !== 'object' || Array.isArray(parsedDetail)) throw new Error('识别结果必须是JSON对象')
                }
            }
            if (data.userDeletedAt && !Number.isFinite(new Date(data.userDeletedAt).getTime())) throw new Error('删除时间格式无效')
            delete data.communityNorm
            delete data.communityDistrict
        } else if (currentTable.value === 'Message') {
            data.senderId = Number(data.senderId)
            data.receiverId = Number(data.receiverId)
        } else if (currentTable.value === 'Chat') {
            data.userId = Number(data.userId)
            data.otherId = Number(data.otherId)
            if (data.latestContentId) {
                data.latestContentId = Number(data.latestContentId)
            }
        }

        if (editMode.value === 'add') {
            // 新增
            switch (currentTable.value) {
                case 'User':
                    response = await createUser(data)
                    break
                case 'Device':
                    response = await createDevice(data)
                    break
                case 'UserDevice':
                    response = await createUserDevice(data)
                    break
                case 'History':
                    response = await createHistory(data)
                    break
                case 'Message':
                    response = await createMessage(data)
                    break
                case 'Chat':
                    response = await createChat(data)
                    break
            }
        } else {
            // 编辑
            switch (currentTable.value) {
                case 'User':
                    response = await updateUser(editForm.value.id, data)
                    break
                case 'Device':
                    response = await updateDevice(editForm.value.id, data)
                    break
                case 'UserDevice':
                    // UserDevice 使用联合主键 (userId, deviceId)
                    response = await updateUserDevice(editForm.value.userId, editForm.value.deviceId, data)
                    break
                case 'History':
                    response = await updateHistory(editForm.value.id, data)
                    break
                case 'Message':
                    response = await updateMessage(editForm.value.id, data)
                    break
                case 'Chat':
                    // Chat 使用联合主键 (userId, otherId)
                    response = await updateChat(editForm.value.userId, editForm.value.otherId, data)
                    break
            }
        }

        if (response && response.code === 0) {
            uni.showToast({ title: '保存成功', icon: 'success' })
            closeEditModal()
            // 重新加载数据
            await refreshAfterMutation()
        } else {
            uni.showToast({
                title: response?.msg || '保存失败',
                icon: 'none'
            })
        }
    } catch (error) {
        console.error('保存失败:', error)
        uni.showToast({
            title: '保存失败：' + (error.msg || error.message || '网络错误'),
            icon: 'none'
        })
    } finally {
        uni.hideLoading()
    }
}

async function previewDeviceImage(value) {
    try { await previewTrashBinImage(value) }
    catch (error) { uni.showToast({ title: '图片预览失败', icon: 'none' }) }
}

function closeEditModal() {
    identityEvidenceRequestId += 1
    identityEvidence.value = null
    identityEvidenceOriginalPhoto = ''
    historyImageRequestId += 1
    historyImageLoading.value = false
    showEditModal.value = false
    editForm.value = {}
}

function onBinTypeChange(e) {
    const types = Object.keys(binTypeLabels)
    editForm.value.type = types[e.detail.value]
}

function onStatusChange(e) {
    editForm.value.status = ['online', 'offline'][e.detail.value]
}

function onCategoryChange(e) {
    // 直接使用选中的汉字值
    editForm.value.category = categories[e.detail.value]
}

function onSourceChange(e) {
    // 使用定义的 sources 数组，只有 'online' 和 'device'
    editForm.value.source = sources[e.detail.value]
}

function onMessageTypeChange(e) {
    const types = messageTypes
    editForm.value.type = types[e.detail.value]
}

function onChatRelationshipChange(e) {
    const relationships = chatRelationships
    editForm.value.relationship = relationships[e.detail.value]
}

function getBinTypeLabel(type) {
    return binTypeLabels[type] || type
}

// 高亮搜索关键字
function highlightText(text) {
    if (!text) return text

    const keyword = searchKeyword.value.trim()
    if (!keyword) return text

    const textStr = String(text)

    // 使用正则表达式进行不区分大小写的搜索
    const regex = new RegExp(`(${keyword})`, 'gi')

    // 替换匹配的文本为带高亮样式的 HTML
    const highlightedText = textStr.replace(regex, `<span style="color: ${isDark.value ? '#ffd700' : '#9a6500'}; font-weight: 800; padding: 2rpx 4rpx; border-radius: 4rpx;">$1</span>`)

    return highlightedText
}

function goBack() {
    const pages = getCurrentPages()
    if (pages.length > 1) {
        uni.navigateBack()
    } else {
        uni.reLaunch({
            url: '/pages/index/index'
        })
    }
}

// 加载统计信息
async function loadStats() {
    adminUser.value = uni.getStorageSync('isAdmin') || false
    try {
        const response = await getDatabaseStats()
        if (response && response.code === 0) {
            const stats = response.data
            databaseDialect.value = stats.dialect || ''
            if (stats.schemas && typeof stats.schemas === 'object') {
                tableSchemas.value = Object.fromEntries(Object.entries(stats.schemas || {}).map(([name, schema]) => [name, normalizeSchemaLabels(schema)]))
            }
            mergeTablesFromStats(stats.tables || [])
            await hydrateMissingTableCounts(stats.tables || [])
            adminUser.value = true
        }
    } catch (error) {
        if(error.msg){
            uni.showToast({
                title: '加载失败：' + error.msg || '网络错误',
                icon: 'none'
            })
        }
        if (error.msg && (error.msg.includes('登录'))) {
            setTimeout(() => {
                uni.reLaunch({
                    url: '/pages/index/index'
                })
            }, 1000)
        } else if (error.msg && (error.msg.includes('权限'))) {
            setTimeout(() => {
                goBack()
            }, 1000)
        }
        console.error('加载统计信息失败:', error)
    }
}

// 初始化
onMounted(async () => {
    syncDatabaseTheme()
    unbindThemeStorage = bindThemeStorageSync()
    uni.$on?.('app-theme-change', syncDatabaseTheme)
    // #ifdef H5
    window.addEventListener('storage', onDatabaseThemeStorage)
    // #endif
    initializeDatabaseView()
    await loadStats()
    await loadTableData()
})

onUnmounted(() => {
    unbindThemeStorage()
    uni.$off?.('app-theme-change', syncDatabaseTheme)
    // #ifdef H5
    window.removeEventListener('storage', onDatabaseThemeStorage)
    // #endif
})
</script>

<style scoped>
.upper-time-picker { margin-top: 6rpx; color: #7bd8de; font-size: 20rpx; }
.database-light .upper-time-picker { color: #087d60; }
.sql-result-info { display: block; margin: 8rpx 0 16rpx; color: #9cc1cd; font-size: 22rpx; }
.database-light .sql-result-info { color: #617a72; }
.sql-header-toggle { margin-left: auto; margin-right: 12rpx; padding: 8rpx 16rpx; border: 1px solid #1f6077; border-radius: 10rpx; color: #6ed9eb; font-size: 22rpx; white-space: nowrap; }
.sql-toggle-secondary { margin-left: 0; }
.table-view-switch { display: flex; margin-left: auto; margin-right: 12rpx; padding: 4rpx; border: 1px solid rgba(64,224,255,.2); border-radius: 10rpx; background: rgba(0,0,0,.12); }
.table-view-tab { padding: 7rpx 15rpx; border-radius: 7rpx; color: #a7cad3; font-size: 22rpx; white-space: nowrap; }
.table-view-tab.active { color: #07303b; background: #68dce7; }
.database-light .table-view-switch { background: #f0f8f3; border-color: #d5e8dc; }
.database-light .table-view-tab { color: #628172; }
.database-light .table-view-tab.active { color: #fff; background: #159774; }
.database-light .sql-header-toggle { color: #087d60; background: #eaf7f0; border-color: #cce9da; }
/* 页面根容器 */
.database-page {
    height: 100vh;
    position: relative;
    overflow: hidden;
}

/* 滚动容器 */
.database-scroll-container {
    height: 100vh;
    width: 100%;
    position: relative;
    overflow-y: auto;
    scrollbar-width: thin;
    scrollbar-color: rgba(64, 224, 255, 0.4) rgba(0, 35, 65, 0.3);
}

.database-scroll-container::-webkit-scrollbar {
    width: 5px;
}

.database-scroll-container::-webkit-scrollbar-track {
    background: rgba(0, 20, 40, 0.4);
    border-radius: 10px;
}

.database-scroll-container::-webkit-scrollbar-thumb {
    background: linear-gradient(
        to bottom,
        rgba(64, 224, 255, 0.15),
        rgba(64, 224, 255, 0.55),
        rgba(64, 224, 255, 0.15)
    );
    border-radius: 10px;
    border: none;
    box-shadow: 0 0 6px rgba(64, 224, 255, 0.4);
    transition: background 0.3s;
}

.database-scroll-container::-webkit-scrollbar-thumb:hover {
    background: linear-gradient(
        to bottom,
        rgba(64, 224, 255, 0.3),
        rgba(64, 224, 255, 0.8),
        rgba(64, 224, 255, 0.3)
    );
    box-shadow: 0 0 10px rgba(64, 224, 255, 0.7);
}

.database-scroll-container::-webkit-scrollbar-corner {
    background: transparent;
}

/* 内容容器 */
.database-container {
    min-height: 100vh;
    background: radial-gradient(ellipse at center, #0a1a2f 0%, #051015 70%, #000508 100%);
    position: relative;
    padding: 0;
    padding-bottom: max(40rpx, calc(40rpx + env(safe-area-inset-bottom)));
    box-sizing: border-box;
}

/* 动态科技背景 */
.tech-background {
    position: fixed;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    z-index: 1;
    pointer-events: none;
}

.grid-overlay {
    position: absolute;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    background-image:
        linear-gradient(rgba(64, 224, 255, 0.12) 1px, transparent 1px),
        linear-gradient(90deg, rgba(64, 224, 255, 0.12) 1px, transparent 1px);
    background-size: 50px 50px;
    animation: gridMove 20s linear infinite;
}

@keyframes gridMove {
    0% {
        transform: translate(0, 0);
    }

    100% {
        transform: translate(50px, 50px);
    }
}

.floating-particles {
    position: absolute;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
}

.particle {
    position: absolute;
    width: 4px;
    height: 4px;
    background: radial-gradient(circle, #40e0ff 0%, transparent 70%);
    border-radius: 50%;
    animation: floatParticle 8s ease-in-out infinite;
}

@keyframes floatParticle {

    0%,
    100% {
        transform: translateY(0) scale(1);
        opacity: 0.3;
    }

    50% {
        transform: translateY(-30px) scale(1.5);
        opacity: 1;
    }
}

.circuit-lines {
    position: absolute;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
}

.line {
    position: absolute;
    background: linear-gradient(90deg, transparent 0%, #40e0ff 50%, transparent 100%);
    opacity: 0.6;
}

.line.horizontal {
    top: 30%;
    left: 0;
    width: 100%;
    height: 2px;
    animation: lineFlowH 6s ease-in-out infinite;
}

.line.vertical {
    top: 0;
    right: 20%;
    width: 2px;
    height: 100%;
    background: linear-gradient(0deg, transparent 0%, #40e0ff 50%, transparent 100%);
    animation: lineFlowV 8s ease-in-out infinite;
}

@keyframes lineFlowH {

    0%,
    100% {
        opacity: 0.3;
    }

    50% {
        opacity: 0.8;
    }
}

@keyframes lineFlowV {

    0%,
    100% {
        opacity: 0.3;
    }

    50% {
        opacity: 0.8;
    }
}

.data-streams {
    position: absolute;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
}

.stream {
    position: absolute;
    width: 1px;
    height: 100%;
    background: linear-gradient(0deg,
            transparent 0%,
            #40e0ff 10%,
            transparent 20%,
            transparent 80%,
            #00ff88 90%,
            transparent 100%);
    animation: streamFlow 4s linear infinite;
}

.stream:nth-child(1) {
    left: 15%;
    animation-delay: 0s;
}

.stream:nth-child(2) {
    left: 35%;
    animation-delay: 1s;
}

.stream:nth-child(3) {
    left: 55%;
    animation-delay: 2s;
}

.stream:nth-child(4) {
    left: 75%;
    animation-delay: 0.5s;
}

.stream:nth-child(5) {
    left: 85%;
    animation-delay: 1.5s;
}

.stream:nth-child(6) {
    left: 95%;
    animation-delay: 2.5s;
}

@keyframes streamFlow {
    0% {
        transform: translateY(-100%);
        opacity: 0;
    }

    10% {
        opacity: 1;
    }

    90% {
        opacity: 1;
    }

    100% {
        transform: translateY(100%);
        opacity: 0;
    }
}

/* 头部状态栏 */
.status-bar {
    position: relative;
    z-index: 10;
    background: rgba(0, 25, 45, 0.9);
    backdrop-filter: blur(10px);
    border-bottom: 1px solid rgba(64, 224, 255, 0.4);
}

.status-bar .back-icon,
.status-bar .refresh-btn .manifest-icon { filter: brightness(0) invert(1); }

.safe-area-top {
    height: env(safe-area-inset-top);
    min-height: 44rpx;
}

/* #ifdef H5 */
.safe-area-top { min-height: 0; }
/* #endif */

.status-content {
    display: flex;
    align-items: center;
    justify-content: space-between;
    box-sizing: border-box;
    min-height: 64px;
    padding: 0 16px;
    position: relative;
}

.back-btn {
    width: 40px;
    height: 40px;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 50%;
    background: rgba(64, 224, 255, 0.1);
    border: 1px solid rgba(64, 224, 255, 0.3);
    cursor: pointer;
    transition: all 0.3s ease;
}

.back-btn:active {
    transform: scale(0.95);
    background: rgba(64, 224, 255, 0.2);
}

.back-icon {
    font-size: 36rpx;
    color: #40e0ff;
    font-weight: bold;
}

.title-text {
    color: #40e0ff;
    font-size: 20px;
    font-weight: 700;
    letter-spacing: 0;
    position: absolute;
    left: 50%;
    transform: translateX(-50%);
    white-space: nowrap;
    text-align: center;
}

.refresh-btn {
    width: 40px;
    height: 40px;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 50%;
    background: rgba(64, 224, 255, 0.1);
    border: 1px solid rgba(64, 224, 255, 0.3);
    font-size: 24rpx;
    cursor: pointer;
    transition: all 0.3s ease;
}

.status-bar .back-btn :deep(.manifest-icon-back) { width: 40px !important; height: 40px !important; }
.status-bar .back-btn :deep(.manifest-icon-back-image) { width: 27px; height: 27px; }
.status-bar .refresh-btn :deep(.manifest-icon) { width: 24px !important; height: 24px !important; }

@media (max-width: 600px) {
    .title-text { font-size: 18px; }
}

.refresh-btn:active {
    transform: scale(0.95);
    background: rgba(64, 224, 255, 0.2);
}

.refresh-btn.rotating {
    animation: rotate 1s linear infinite;
}

@keyframes rotate {
    0% {
        transform: rotate(0deg);
    }

    100% {
        transform: rotate(360deg);
    }
}

/* 数据表选择卡片 */
.tables-card {
    position: relative;
    z-index: 10;
    margin: 16rpx 0;
    background: rgba(0, 35, 65, 0.95);
    backdrop-filter: blur(20px);
    border-bottom: 1px solid rgba(64, 224, 255, 0.4);
    padding: 12rpx 0;
}

.tables-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0 20rpx 8rpx;
}

.tables-header-left {
    display: flex;
    flex-direction: column;
    gap: 4rpx;
}

.tables-title {
    color: #40e0ff;
    font-size: 26rpx;
    font-weight: 700;
    line-height: 1.2;
}

.tables-subtitle {
    color: rgba(255, 255, 255, 0.55);
    font-size: 20rpx;
    line-height: 1.2;
}

.tables-toggle {
    width: 56rpx;
    height: 56rpx;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 50%;
    background: rgba(64, 224, 255, 0.1);
    border: 1px solid rgba(64, 224, 255, 0.28);
    color: #40e0ff;
    flex-shrink: 0;
}

.tables-toggle:active {
    transform: scale(0.95);
}

.tables-grid {
    display: flex;
    flex-wrap: wrap;
    gap: 10rpx;
    padding: 0 20rpx;
}

.table-item {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 4rpx;
    padding: 14rpx 10rpx 12rpx;
    background: rgba(64, 224, 255, 0.05);
    border-radius: 16rpx;
    border: 2px solid rgba(64, 224, 255, 0.2);
    cursor: pointer;
    transition: all 0.3s ease;
    flex-shrink: 0;
    min-width: calc(25% - 10rpx);
    flex: 1 1 calc(25% - 10rpx);
    position: relative;
}

.table-item:active {
    transform: scale(0.95);
}

.table-item.active {
    background: rgba(64, 224, 255, 0.2);
    border-color: rgba(64, 224, 255, 0.6);
    box-shadow: 0 0 20rpx rgba(64, 224, 255, 0.3);
}

.table-icon {
    font-size: 32rpx;
    flex-shrink: 0;
}

.table-info {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 2rpx;
}

.table-name {
    color: #ffffff;
    font-size: 22rpx;
    font-weight: 500;
    line-height: 1.2;
}

.table-count {
    color: #40e0ff;
    font-size: 18rpx;
    font-weight: 600;
    line-height: 1;
}

@media (max-width: 520px) {
    .table-item {
        min-width: calc(25% - 10rpx);
        flex-basis: calc(25% - 10rpx);
    }

    .tables-header {
        padding: 0 16rpx 8rpx;
    }

    .tables-title {
        font-size: 24rpx;
    }

    .tables-subtitle {
        font-size: 18rpx;
    }
}

/* 搜索栏 */
.search-card {
    position: relative;
    z-index: 10;
    margin: 0 40rpx 20rpx;
    background: rgba(0, 35, 65, 0.95);
    backdrop-filter: blur(20px);
    border-radius: 30rpx;
    border: 1px solid rgba(64, 224, 255, 0.4);
    padding: 20rpx 24rpx;
}

.search-container {
    display: flex;
    align-items: center;
    gap: 12rpx;
    background: rgba(64, 224, 255, 0.05);
    border: 1px solid rgba(64, 224, 255, 0.3);
    border-radius: 20rpx;
    padding: 0 20rpx;
    height: 72rpx;
}

.search-icon {
    font-size: 28rpx;
    color: rgba(64, 224, 255, 0.6);
    flex-shrink: 0;
}

.search-input {
    flex: 1;
    min-width: 0;
    height: 100%;
    font-size: 26rpx;
    color: #ffffff;
    background: transparent;
    border: none;
    outline: none;
}

.search-input::placeholder {
    color: rgba(255, 255, 255, 0.4);
}

.search-clear {
    width: 36rpx;
    height: 36rpx;
    display: flex;
    align-items: center;
    justify-content: center;
    background: rgba(255, 255, 255, 0.1);
    border-radius: 50%;
    cursor: pointer;
    flex-shrink: 0;
    font-size: 20rpx;
    color: rgba(255, 255, 255, 0.6);
    transition: all 0.3s ease;
}

.search-clear:active {
    background: rgba(255, 255, 255, 0.2);
    transform: scale(0.9);
}

.search-btn {
    padding: 12rpx 24rpx;
    background: rgba(64, 224, 255, 0.2);
    border: 1px solid rgba(64, 224, 255, 0.5);
    border-radius: 16rpx;
    font-size: 24rpx;
    color: #40e0ff;
    cursor: pointer;
    transition: all 0.3s ease;
    flex-shrink: 0;
}

.search-btn:active {
    background: rgba(64, 224, 255, 0.3);
    transform: scale(0.95);
}

/* 时间筛选栏 */
.filter-container {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 12rpx;
    margin-top: 16rpx;
    padding-top: 16rpx;
    border-top: 1px solid rgba(64, 224, 255, 0.2);
}

.filter-item {
    flex: 0 0 calc(33.33% - 8rpx);
    min-width: 180rpx;
    display: flex;
    flex-direction: column;
    gap: 8rpx;
}

.filter-label {
    font-size: 22rpx;
    color: rgba(255, 255, 255, 0.6);
    padding-left: 4rpx;
}

.filter-picker {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 14rpx 16rpx;
    background: rgba(64, 224, 255, 0.05);
    border: 1px solid rgba(64, 224, 255, 0.3);
    border-radius: 16rpx;
    min-height: 60rpx;
}

.filter-value {
    font-size: 24rpx;
    color: #ffffff;
    flex: 1;
}

.picker-arrow {
    font-size: 20rpx;
    color: rgba(64, 224, 255, 0.6);
    margin-left: 8rpx;
}

.filter-actions {
    display: flex;
    align-items: flex-end;
    padding-bottom: 2rpx;
}

.filter-reset-btn {
    padding: 14rpx 20rpx;
    background: rgba(239, 68, 68, 0.2);
    border: 1px solid rgba(239, 68, 68, 0.5);
    border-radius: 16rpx;
    font-size: 24rpx;
    color: #ef4444;
    cursor: pointer;
    transition: all 0.3s ease;
    white-space: nowrap;
}

.filter-reset-btn:active {
    background: rgba(239, 68, 68, 0.3);
    transform: scale(0.95);
}

/* 数据展示卡片 */
.data-card {
    position: relative;
    /* Grid dialogs must also sit above sibling cards and the footer tip. */
    z-index: 11;
    margin: 0 40rpx 30rpx;
    background: rgba(0, 35, 65, 0.95);
    border-radius: 30rpx;
    border: 1px solid rgba(64, 224, 255, 0.4);
    padding: 28rpx;
}

.data-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16rpx;
    min-width: 0;
    margin-bottom: 24rpx;
}

.data-title {
    flex: none;
    color: #40e0ff;
    font-size: 32rpx;
    font-weight: 600;
}

.data-actions {
    flex: 0 1 auto;
    min-width: 0;
    display: flex;
    align-items: center;
    justify-content: flex-end;
    flex-wrap: wrap;
    gap: 12rpx;
}

.table-description {
    flex: 1 1 0;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    color: rgba(255, 255, 255, 0.72);
    font-size: 22rpx;
    line-height: 1.5;
}

.settings-link {
    flex: none;
}

.item-action-btn.detail {
    color: #40e0ff;
    font-size: 22rpx;
}

.record-detail-field {
    padding: 20rpx 0;
    border-bottom: 1px solid rgba(64, 224, 255, 0.15);
}

.record-detail-value {
    display: block;
    margin-top: 12rpx;
    color: rgba(255, 255, 255, 0.88);
    font-size: 24rpx;
    line-height: 1.6;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
    word-break: break-word;
}

.action-text-btn {
    padding: 10rpx 16rpx;
    border: 1px solid rgba(64, 224, 255, 0.32);
    border-radius: 12rpx;
    background: rgba(64, 224, 255, 0.1);
    color: #40e0ff;
    font-size: 22rpx;
    white-space: nowrap;
}

.action-text-btn.danger {
    color: #ff7b86;
    border-color: rgba(255, 90, 102, 0.4);
    background: rgba(255, 90, 102, 0.1);
}

.action-text-btn.disabled {
    opacity: 0.4;
}

.selection-count {
    color: rgba(255, 255, 255, 0.7);
    font-size: 20rpx;
    white-space: nowrap;
}

.action-icon-btn {
    width: 56rpx;
    height: 56rpx;
    display: flex;
    align-items: center;
    justify-content: center;
    background: rgba(64, 224, 255, 0.1);
    border-radius: 50%;
    border: 1px solid rgba(64, 224, 255, 0.3);
    font-size: 28rpx;
    cursor: pointer;
    transition: all 0.3s ease;
}

.action-icon-btn:active {
    transform: scale(0.9);
    background: rgba(64, 224, 255, 0.2);
}

.data-view-switch { display: flex; flex-wrap: wrap; align-items: center; gap: 10rpx; margin: 4rpx 0 12rpx; }
.data-view-hint { color: #8ca8bb; font-size: 20rpx; margin-left: 4rpx; }
.data-column-option { margin-left: auto; flex-shrink: 0; }
@media (max-width: 500px) { .data-view-hint { display: none; } }
.data-view-label { color: #91aabb; font-size: 21rpx; margin-right: 4rpx; }
.data-view-option { color: #a9c4d1; background: rgba(64, 224, 255, .08); border: 1px solid rgba(64, 224, 255, .2); border-radius: 9rpx; padding: 8rpx 18rpx; font-size: 21rpx; }
.data-view-option.active { color: #072d3b; background: #61ddea; border-color: #61ddea; }
.data-list {
    display: flex;
    flex-direction: column;
    gap: 12rpx;
}

.data-item {
    display: flex;
    gap: 16rpx;
    padding: 16rpx;
    background: rgba(64, 224, 255, 0.05);
    border-radius: 12rpx;
    border: 1px solid rgba(64, 224, 255, 0.2);
    align-items: stretch;
    min-height: 90rpx;
}

/* ID列样式（所有表统一） */
.data-id-column {
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    width: 70rpx;
    padding: 8rpx;
}

.data-item.selected {
    border-color: rgba(64, 224, 255, 0.75);
    background: rgba(64, 224, 255, 0.1);
}

.data-item.selectable {
    cursor: pointer;
}

.id-badge {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 54rpx;
    height: 54rpx;
    background: linear-gradient(135deg, rgba(64, 224, 255, 0.2) 0%, rgba(64, 224, 255, 0.1) 100%);
    border-radius: 10rpx;
    border: 2px solid rgba(64, 224, 255, 0.4);
    box-shadow: 0 2rpx 8rpx rgba(64, 224, 255, 0.15);
}

.id-number {
    display: block;
    width: 100%;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    text-align: center;
    color: #40e0ff;
    font-size: 24rpx;
    font-weight: 700;
    letter-spacing: 0.5rpx;
}

.data-content {
    flex: 1;
    display: flex;
    flex-direction: column;
}

.data-content-inner {
    display: flex;
    flex-direction: column;
    gap: 6rpx;
}

.data-row {
    display: flex;
    gap: 10rpx;
    align-items: center;
}

.admin-image-list { display: flex; flex-wrap: wrap; gap: 12rpx; }
.admin-image-field { display: flex; flex-direction: column; gap: 10rpx; }
.image-raw-toggle { color: #40e0ff; font-size: 22rpx; padding: 10rpx 0; }
.device-image-thumb {
    width: 72rpx;
    height: 72rpx;
    flex-shrink: 0;
    border-radius: 8rpx;
    background: rgba(64, 224, 255, 0.08);
}

.device-image-action {
    color: #40e0ff;
    font-size: 20rpx;
}

.data-label {
    color: rgba(255, 255, 255, 0.6);
    font-size: 22rpx;
    min-width: 90rpx;
    flex-shrink: 0;
}

.data-value {
    color: #ffffff;
    font-size: 22rpx;
    flex: 1;
    word-break: break-all;
}

.data-value.highlight {
    color: #40e0ff;
    font-weight: 600;
}

.data-value.success {
    color: #22c55e;
    font-weight: 600;
}

.data-value.error {
    color: #ef4444;
    font-weight: 600;
}

/* rich-text 组件样式继承 */
rich-text {
    line-height: inherit;
    word-break: break-all;
}

.data-item-actions {
    display: flex;
    flex-direction: row;
    align-items: center;
    gap: 8rpx;
    justify-content: center;
}

/* 竖排不增加卡片高度时优先竖排（由 updateActionLayout 逐卡测量后加 vertical） */
.data-item-actions.vertical {
    flex-direction: column;
    gap: 6rpx;
}

.item-action-btn {
    width: 44rpx;
    height: 44rpx;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 50%;
    font-size: 22rpx;
    cursor: pointer;
    transition: all 0.3s ease;
}

.item-action-btn.edit {
    background: rgba(59, 130, 246, 0.1);
    border: 1px solid rgba(59, 130, 246, 0.3);
}

.item-action-btn.edit:active {
    transform: scale(0.9);
    background: rgba(59, 130, 246, 0.2);
}

.item-action-btn.delete {
    background: rgba(239, 68, 68, 0.1);
    border: 1px solid rgba(239, 68, 68, 0.3);
}

.item-action-btn.delete:active {
    transform: scale(0.9);
    background: rgba(239, 68, 68, 0.2);
}

.item-action-btn.graph {
    background: rgba(64, 224, 255, 0.1);
    border: 1px solid rgba(64, 224, 255, 0.3);
}

.item-action-btn.graph:active {
    transform: scale(0.9);
    background: rgba(64, 224, 255, 0.2);
}

.no-data {
    text-align: center;
    padding: 60rpx 20rpx;
}

.no-data-text {
    color: rgba(255, 255, 255, 0.5);
    font-size: 26rpx;
}

/* 分页器样式 */
.pagination {
    position: relative;
    z-index: 10;
    margin: 20rpx 0rpx;
    padding: 12rpx 20rpx;
    background: rgba(0, 35, 65, 0.95);
    backdrop-filter: blur(20px);
    border-radius: 10rpx;
    border: 1px solid rgba(64, 224, 255, 0.2);
}

.pagination-main {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8rpx;
}

.pagination-left {
    flex: 0 0 auto;
}

.page-size-picker {
    display: flex;
    align-items: center;
}

.page-size-picker {
    gap: 8rpx;
    padding: 10rpx 14rpx;
    color: #40e0ff;
    background: rgba(64, 224, 255, 0.1);
    border: 1px solid rgba(64, 224, 255, 0.35);
    border-radius: 12rpx;
    font-size: 22rpx;
    white-space: nowrap;
}

.pagination-center {
    flex: 0 1 auto;
    min-width: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
}

.page-text {
    color: #40e0ff;
    font-size: 26rpx;
    font-weight: 600;
}

.total-text {
    color: rgba(255, 255, 255, 0.6);
    font-size: 20rpx;
}

.page-btn {
    padding: 10rpx 18rpx;
    background: rgba(64, 224, 255, 0.1);
    border: 1px solid rgba(64, 224, 255, 0.35);
    border-radius: 12rpx;
    color: #40e0ff;
    font-size: 28rpx;
    cursor: pointer;
    transition: all 0.2s ease;
    display: flex;
    align-items: center;
    justify-content: center;
}

.page-btn.disabled {
    opacity: 0.25;
    cursor: not-allowed;
}

.page-jump {
    display: flex;
    align-items: center;
    flex: 0 0 auto;
    gap: 6rpx;
}

.page-jump-label {
    color: rgba(255, 255, 255, 0.72);
    font-size: 20rpx;
}

.page-jump-input {
    box-sizing: border-box;
    width: 82rpx;
    height: 52rpx;
    padding: 0 8rpx;
    color: #ffffff;
    background: rgba(64, 224, 255, 0.06);
    border: 1px solid rgba(64, 224, 255, 0.3);
    border-radius: 10rpx;
    text-align: center;
    font-size: 22rpx;
}

.page-jump-btn {
    padding: 10rpx 12rpx;
    color: #40e0ff;
    background: rgba(64, 224, 255, 0.12);
    border: 1px solid rgba(64, 224, 255, 0.35);
    border-radius: 10rpx;
    font-size: 20rpx;
}

.pagination-step {
    padding-left: 12rpx;
    padding-right: 12rpx;
    flex: 0 0 auto;
}

@media (min-width: 768px) {
    .pagination {
        padding: 20rpx 28rpx;
    }

    .pagination-main {
        gap: 24rpx;
    }

    .page-size-picker {
        gap: 12rpx;
        padding: 14rpx 20rpx;
        font-size: 24rpx;
    }

    .pagination-center {
        min-width: 120rpx;
    }

    .page-text {
        font-size: 30rpx;
    }

    .total-text {
        font-size: 22rpx;
    }

    .page-btn {
        padding: 14rpx 22rpx;
    }

    .pagination-step {
        padding-left: 20rpx;
        padding-right: 20rpx;
    }

    .page-jump {
        gap: 10rpx;
    }

    .page-jump-input {
        width: 104rpx;
        height: 64rpx;
        font-size: 24rpx;
    }

    .page-jump-btn {
        padding: 14rpx 20rpx;
        font-size: 22rpx;
    }
}

/* 编辑弹窗 */
.modal-overlay {
    position: fixed;
    top: 0;
    left: 0;
    right: 0;
    bottom: 0;
    background: rgba(0, 0, 0, 0.7);
    backdrop-filter: blur(10px);
    z-index: 100;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 30rpx 20rpx;
}

.modal-container {
    width: 100%;
    max-width: 680rpx;
    max-height: 85vh;
    background: rgba(0, 35, 65, 0.98);
    border-radius: 30rpx;
    border: 2px solid rgba(64, 224, 255, 0.5);
    box-shadow: 0 0 40rpx rgba(64, 224, 255, 0.3);
    display: flex;
    flex-direction: column;
    overflow: hidden;
}

.bulk-edit-modal {
    width: 100%;
    max-width: 680rpx;
    background: rgba(0, 35, 65, 0.98);
    border-radius: 30rpx;
    border: 2px solid rgba(64, 224, 255, 0.5);
    box-shadow: 0 0 40rpx rgba(64, 224, 255, 0.3);
}

.bulk-edit-content {
    padding: 28rpx 24rpx;
}

.bulk-edit-value {
    margin-top: 24rpx;
}

.bulk-edit-switch {
    display: flex;
    align-items: center;
    justify-content: space-between;
    min-height: 76rpx;
    padding: 0 20rpx;
    color: #ffffff;
    background: rgba(64, 224, 255, 0.05);
    border: 1px solid rgba(64, 224, 255, 0.3);
    border-radius: 16rpx;
}

.modal-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 28rpx 24rpx;
    border-bottom: 1px solid rgba(64, 224, 255, 0.3);
}

.modal-title {
    color: #40e0ff;
    font-size: 30rpx;
    font-weight: 600;
}

.modal-close {
    width: 44rpx;
    height: 44rpx;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 50%;
    background: rgba(239, 68, 68, 0.1);
    border: 1px solid rgba(239, 68, 68, 0.3);
    color: #ef4444;
    font-size: 26rpx;
    cursor: pointer;
    transition: all 0.3s ease;
    flex-shrink: 0;
}

.modal-close:active {
    transform: scale(0.9);
    background: rgba(239, 68, 68, 0.2);
}

.modal-body {
    flex: 1;
    padding: 24rpx;
    overflow-y: auto;
    scrollbar-width: thin;
    scrollbar-color: rgba(64, 224, 255, 0.35) rgba(0, 25, 50, 0.2);
}

.modal-body::-webkit-scrollbar {
    width: 4px;
}

.modal-body::-webkit-scrollbar-track {
    background: rgba(0, 20, 40, 0.3);
    border-radius: 10px;
    margin: 8px 0;
}

.modal-body::-webkit-scrollbar-thumb {
    background: linear-gradient(
        to bottom,
        rgba(64, 224, 255, 0.1),
        rgba(64, 224, 255, 0.5),
        rgba(64, 224, 255, 0.1)
    );
    border-radius: 10px;
    box-shadow: 0 0 5px rgba(64, 224, 255, 0.35);
    transition: background 0.3s;
}

.modal-body::-webkit-scrollbar-thumb:hover {
    background: linear-gradient(
        to bottom,
        rgba(64, 224, 255, 0.25),
        rgba(64, 224, 255, 0.75),
        rgba(64, 224, 255, 0.25)
    );
    box-shadow: 0 0 8px rgba(64, 224, 255, 0.6);
}

.form-item {
    margin-bottom: 28rpx;
}

.form-item.checkbox-item {
    display: flex;
    align-items: center;
    justify-content: space-between;
}

.form-label {
    display: block;
    color: rgba(255, 255, 255, 0.8);
    font-size: 26rpx;
    margin-bottom: 12rpx;
}

.required-mark {
    color: #ef4444;
    margin-left: 6rpx;
}

.checkbox-item .form-label {
    margin-bottom: 0;
}

.form-input {
    width: 100%;
    height: 76rpx;
    padding: 0 20rpx;
    background: rgba(64, 224, 255, 0.05);
    border: 1px solid rgba(64, 224, 255, 0.3);
    border-radius: 16rpx;
    color: #ffffff;
    font-size: 26rpx;
    box-sizing: border-box;
}

.form-input:focus {
    border-color: rgba(64, 224, 255, 0.6);
    background: rgba(64, 224, 255, 0.1);
}

.form-textarea {
    width: 100%;
    min-height: 140rpx;
    padding: 14rpx 20rpx;
    background: rgba(64, 224, 255, 0.05);
    border: 1px solid rgba(64, 224, 255, 0.3);
    border-radius: 16rpx;
    color: #ffffff;
    font-size: 26rpx;
    box-sizing: border-box;
    line-height: 1.6;
}

.form-textarea:focus {
    border-color: rgba(64, 224, 255, 0.6);
    background: rgba(64, 224, 255, 0.1);
}

.image-preview-container {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 16rpx;
    padding: 16rpx;
    background: rgba(64, 224, 255, 0.05);
    border: 1px solid rgba(64, 224, 255, 0.3);
    border-radius: 16rpx;
}

.form-image-preview {
    width: 300rpx;
    height: 300rpx;
    border-radius: 12rpx;
    border: 1px solid rgba(64, 224, 255, 0.3);
    background: rgba(0, 0, 0, 0.3);
    cursor: zoom-in;
}

.image-preview-overlay {
    position: fixed;
    top: 0;
    right: 0;
    bottom: 0;
    left: 0;
    z-index: 200;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 72rpx 28rpx 28rpx;
    box-sizing: border-box;
    background: rgba(0, 0, 0, 0.92);
}

.image-preview-large {
    width: 100%;
    height: 88vh;
}

.image-preview-close {
    position: absolute;
    top: 24rpx;
    right: 28rpx;
    z-index: 1;
    width: 72rpx;
    height: 72rpx;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 50%;
    color: #ffffff;
    background: rgba(255, 255, 255, 0.16);
    font-size: 48rpx;
    line-height: 1;
}

.image-delete-btn {
    padding: 16rpx 32rpx;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 6rpx;
    background: rgba(239, 68, 68, 0.2);
    border: 1px solid rgba(239, 68, 68, 0.5);
    border-radius: 12rpx;
    color: #ef4444;
    font-size: 26rpx;
    cursor: pointer;
}

/* 时间信息区域样式 */
.time-info-section {
    padding: 0rpx 36rpx 0rpx 0rpx;
}

.time-info-item {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 3rpx 0;
}

.time-label {
    color: rgba(255, 255, 255, 0.6);
    font-size: 24rpx;
    flex-shrink: 0;
}

.time-value {
    color: #ffffff;
    font-size: 24rpx;
    font-family: 'Courier New', monospace;
    text-align: right;
    flex: 1;
    margin-left: 16rpx;
    margin-right: 16rpx;
    transition: all 0.3s ease;
}

.image-delete-btn:active {
    transform: scale(0.95);
    background: rgba(239, 68, 68, 0.3);
}

.form-tip {
    display: flex;
    align-items: center;
    gap: 12rpx;
    padding: 20rpx;
    background: rgba(64, 224, 255, 0.05);
    border-radius: 12rpx;
    border: 1px solid rgba(64, 224, 255, 0.2);
}

.form-tip .tip-icon {
    font-size: 28rpx;
}

.form-tip .tip-text {
    color: rgba(255, 255, 255, 0.7);
    font-size: 24rpx;
    line-height: 1.5;
}

.picker-view {
    width: 100%;
    height: 80rpx;
    padding: 0 24rpx;
    background: rgba(64, 224, 255, 0.05);
    border: 1px solid rgba(64, 224, 255, 0.3);
    border-radius: 16rpx;
    color: #ffffff;
    font-size: 26rpx;
    display: flex;
    align-items: center;
    box-sizing: border-box;
}

.modal-footer {
    display: flex;
    gap: 16rpx;
    padding: 32rpx;
    border-top: 1px solid rgba(64, 224, 255, 0.3);
}

.modal-btn {
    flex: 1;
    height: 80rpx;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 16rpx;
    font-size: 28rpx;
    font-weight: 600;
    cursor: pointer;
    transition: all 0.3s ease;
}

.modal-btn.cancel {
    background: rgba(156, 163, 175, 0.1);
    border: 1px solid rgba(156, 163, 175, 0.3);
    color: rgba(255, 255, 255, 0.8);
}

.modal-btn.cancel:active {
    transform: scale(0.95);
    background: rgba(156, 163, 175, 0.2);
}

.modal-btn.confirm {
    background: rgba(64, 224, 255, 0.2);
    border: 1px solid rgba(64, 224, 255, 0.5);
    color: #40e0ff;
}

.modal-btn.confirm:active {
    transform: scale(0.95);
    background: rgba(64, 224, 255, 0.3);
}



/* 底部提示 */
.footer-tip {
    position: relative;
    z-index: 10;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8rpx;
    margin: 30rpx 40rpx;
    padding: 20rpx;
    background: rgba(64, 224, 255, 0.05);
    border-radius: 16rpx;
    border: 1px solid rgba(64, 224, 255, 0.2);
}

.tip-icon {
    font-size: 24rpx;
}

.tip-text {
    color: rgba(255, 255, 255, 0.7);
    font-size: 22rpx;
}

/* 浅色主题：仅覆盖配色，深色主题沿用上面的样式。 */
.filter-toggle { display: flex; align-items: center; gap: 6rpx; flex-shrink: 0; padding: 10rpx 14rpx; border: 1px solid rgba(100, 220, 235, .35); border-radius: 10rpx; color: #a7eaf3; background: rgba(64, 224, 255, .08); font-size: 22rpx; white-space: nowrap; }
.filter-toggle.active { color: #fff0bd; border-color: #e6bd62; background: rgba(230, 189, 98, .14); }
.filter-toggle-count { min-width: 26rpx; padding: 1rpx 5rpx; border-radius: 20rpx; color: #123b46; background: #f5d47d; text-align: center; font-size: 19rpx; }
.filter-toggle-arrow { font-size: 18rpx; }
.database-light .filter-toggle { color: #087d60; background: #eaf7f0; border-color: #cce9da; }
.database-light .filter-toggle.active { color: #805800; background: #fff4d8; border-color: #e0b65a; }
.database-light .filter-toggle-count { color: #fff; background: #a9770a; }

.column-filter-notice { color: #9ee6f0; font-size: 22rpx; margin: 12rpx 4rpx 0; }
.database-light .column-filter-notice { color: #087d60; }

.database-light .database-container { background: linear-gradient(165deg, #edf8f3 0%, #f5f9f7 48%, #edf4f7 100%); }
.database-light .tech-background { opacity: .16; }
.database-light .status-bar { background: rgba(251, 255, 253, .96); border-color: #d9ebe3; }
.database-light .status-bar .back-icon, .database-light .status-bar .refresh-btn .manifest-icon { filter: none; }
.database-light .title-text { color: #173b34; }
.database-light .back-btn, .database-light .refresh-btn, .database-light .tables-toggle { background: #e9f6f0; border-color: #c6e6d7; color: #087d60; }
.database-light .tables-card, .database-light .search-card, .database-light .data-card, .database-light .pagination { background: rgba(255, 255, 255, .96); border-color: #d6e9e0; box-shadow: 0 6rpx 24rpx rgba(25, 94, 69, .06); }
.database-light .tables-title, .database-light .data-title, .database-light .modal-title { color: #153d32; }
.database-light .tables-subtitle, .database-light .table-description, .database-light .filter-label, .database-light .data-label, .database-light .selection-count, .database-light .total-text, .database-light .page-jump-label, .database-light .time-label, .database-light .form-label, .database-light .form-tip .tip-text, .database-light .footer-tip .tip-text, .database-light .data-view-hint, .database-light .data-view-label { color: #617a72; }
.database-light .table-item, .database-light .search-container, .database-light .filter-picker, .database-light .data-item, .database-light .id-badge, .database-light .form-tip, .database-light .footer-tip { background: #f5faf7; border-color: #d6e9df; box-shadow: none; }
.database-light .table-item.active, .database-light .data-item.selected { background: #e0f5eb; border-color: #64c59a; box-shadow: 0 3rpx 12rpx rgba(19, 144, 96, .12); }
.database-light .table-name, .database-light .data-value, .database-light .filter-value, .database-light .search-input, .database-light .record-detail-value, .database-light .time-value { color: #243d36; }
.database-light .search-input::placeholder, .database-light .form-input::placeholder, .database-light .form-textarea::placeholder { color: #94a9a0; }
.database-light .table-count, .database-light .id-number, .database-light .data-value.highlight, .database-light .device-image-action, .database-light .image-raw-toggle, .database-light .page-text, .database-light .item-action-btn.detail, .database-light .picker-arrow { color: #087e60; }
.database-light .search-icon, .database-light .search-clear { color: #648a7a; }
.database-light .filter-container, .database-light .modal-header, .database-light .modal-footer, .database-light .record-detail-field { border-color: #e0eee6; }
.database-light .search-btn, .database-light .action-text-btn, .database-light .action-icon-btn, .database-light .page-size-picker, .database-light .page-btn, .database-light .page-jump-btn, .database-light .data-view-option { color: #087d60; background: #eaf7f0; border-color: #cce9da; }
.database-light .data-view-option.active { color: #fff; background: #0d9a70; border-color: #0d9a70; }
.database-light .action-text-btn.danger, .database-light .item-action-btn.delete, .database-light .filter-reset-btn { color: #c24c50; background: #fff1f0; border-color: #f2d2cf; }
.database-light .item-action-btn.edit { background: #e4f5ec; border-color: #bee7d1; }
.database-light .item-action-btn.graph { background: #e4f5ec; border-color: #bee7d1; }
.database-light .page-jump-input, .database-light .form-input, .database-light .form-textarea, .database-light .picker-view, .database-light .bulk-edit-switch { color: #243d36; background: #f5faf7; border-color: #d3e7dc; }
.database-light .form-input:focus, .database-light .form-textarea:focus { background: #fff; border-color: #49bb8d; }
.database-light .modal-overlay { background: rgba(20, 45, 37, .42); }
.database-light .modal-container, .database-light .bulk-edit-modal { background: #fff; border-color: #d6e9df; box-shadow: 0 18rpx 58rpx rgba(25, 68, 49, .18); }
.database-light .modal-btn.cancel { color: #526b61; background: #f0f5f2; border-color: #dce8e1; }
.database-light .modal-btn.confirm { color: #fff; background: #0d9a70; border-color: #0d9a70; }
.database-light .form-tip { color: #617a72; }
.database-light .no-data-text { color: #789087; }
.database-light .database-scroll-container::-webkit-scrollbar-track, .database-light .modal-body::-webkit-scrollbar-track { background: #edf7f1; }
.database-light .database-scroll-container::-webkit-scrollbar-thumb { background: #a8cdbb; box-shadow: none; }
.database-light .database-scroll-container { scrollbar-color: #a8cdbb #edf7f1; }
</style>
