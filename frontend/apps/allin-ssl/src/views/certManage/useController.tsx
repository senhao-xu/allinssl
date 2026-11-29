import { NButton, NSpace, NTag, NFlex, NFormItem, NGrid, NFormItemGi, NSelect, NInput, NInputNumber, NRadioGroup, NRadio, NSpin, NText, type DataTableColumns } from 'naive-ui'
import {
	useModal,
	useTable,
	useDialog,
	useFormHooks,
	useModalHooks,
	useForm,
	useLoadingMask,
	useMessage,
	useSearch,
} from '@baota/naive-ui/hooks'
import { useError } from '@baota/hooks/error'
import { $t } from '@locales/index'
import { getDaysDiff } from '@baota/utils/date'
import { noSideSpace } from '@lib/utils'
import DnsProviderSelect from '@components/DnsProviderSelect'
import SvgIcon from '@components/SvgIcon'
import { getEabList } from '@api/access'
import CAManageModal from '@autoDeploy/components/CAManageModal'

import { useStore } from './useStore'

import type { CertItem, CertListParams } from '@/types/cert'

const { handleError } = useError()
const { useFormTextarea } = useFormHooks()
const {
	fetchCertList,
	downloadExistingCert,
	deleteExistingCert,
	uploadNewCert,
	applyNewCert,
	uploadForm,
	applyForm,
	resetUploadForm,
	resetApplyCertForm,
	deleteBatchCerts,
} = useStore()
const { confirm } = useModalHooks()
/**
 * 计算证书剩余天数
 * @param cert 证书项
 * @returns 剩余天数，如果无法计算则返回 null
 */
const calculateRemainingDays = (cert: CertItem): number | null => {
	// 首先尝试使用后端提供的 end_day 字段
	const endDay = Number(cert.end_day)
	if (!isNaN(endDay) && endDay !== 0) {
		return endDay
	}

	// 如果 end_day 无效，则根据 end_time 计算
	if (cert.end_time) {
		try {
			const endTime = new Date(cert.end_time)
			const currentTime = new Date()

			// 检查日期是否有效
			if (isNaN(endTime.getTime())) {
				return null
			}

			// 计算剩余天数
			const endDay = getDaysDiff(currentTime, endTime)
			return endDay
		} catch (error) {
			console.warn('计算证书剩余天数失败:', error)
			return null
		}
	}

	return null
}

/**
 * useController
 * @description 证书管理业务逻辑控制器
 * @returns {object} 返回controller对象
 */
export const useController = () => {
	const checkedRowKeysRef = ref<(string | number)[]>([])
	const batchActionRef = ref<string>('delete')
	const statusFilterRef = ref<number | null>(null)

	const handleCheck: (rowKeys: (string | number)[]) => void = (rowKeys) => {
		checkedRowKeysRef.value = rowKeys
	}

	const handleBatchAction = async () => {
		if (checkedRowKeysRef.value.length === 0) {
			return
		}
		if (batchActionRef.value === 'delete') {
			useDialog({
				title: '批量删除证书',
				content: `确定要删除选中的 ${checkedRowKeysRef.value.length} 个证书吗？`,
				onPositiveClick: async () => {
					try {
						await deleteBatchCerts(checkedRowKeysRef.value)
						checkedRowKeysRef.value = []
						await fetch()
					} catch (error) {
						handleError(error)
					}
				},
			})
		}
	}

	/**
	 * @description 创建表格列配置
	 * @returns {DataTableColumns<CertItem>} 返回表格列配置数组
	 */
	const createColumns = (): DataTableColumns<CertItem> => [
		{
			type: 'selection',
		},
		{
			title: $t('t_17_1745227838561'),
			key: 'domains',
			width: 200,
			ellipsis: {
				tooltip: true,
			},
		},
		{
			title: $t('t_18_1745227838154'),
			key: 'issuer',
			width: 200,
			ellipsis: {
				tooltip: true,
			},
		},
		{
			title: $t('t_21_1745227837972'),
			key: 'source',
			width: 100,
			render: (row: CertItem) => (row.source !== 'upload' ? $t('t_22_1745227838154') : $t('t_23_1745227838699')),
		},
		{
			title: $t('t_19_1745227839107'),
			key: 'end_day',
			width: 100,
			filterOptions: [
				{ label: '已过期', value: -1 },
				{ label: '即将过期', value: 1 },
				{ label: '正常', value: 2 },
			],
			filterMultiple: false,
			filter: (value: number, row: CertItem) => {
				const endDay = calculateRemainingDays(row)
				if (endDay === null) return false
				if (value === -1) return endDay <= 0
				if (value === 1) return endDay > 0 && endDay < 30
				if (value === 2) return endDay >= 30
				return true
			},
			render: (row: CertItem) => {
				const endDay = calculateRemainingDays(row)

				// 如果无法计算剩余天数，显示获取失败
				if (endDay === null) {
					return (
						<NTag round type="error" size="small">
						获取失败
						</NTag>
					);
				}

				// 根据剩余天数确定显示样式和文本
				const config = [
					[endDay <= 0, 'error', $t('t_0_1746001199409')],
					[endDay < 30, 'warning', $t('t_1_1745999036289', { days: endDay })],
					[endDay >= 30, 'success', $t('t_0_1745999035681', { days: endDay })],
				] as [boolean, 'success' | 'error' | 'warning' | 'default' | 'info' | 'primary', string][]

				const matchedConfig = config.find((item) => item[0])
				const [, type, text] = matchedConfig ?? ['default', 'error', '获取失败']

				return (
					<NTag round type={type} size="small">
						{text}
					</NTag>
				)
			},
		},
		{
			title: $t('t_20_1745227838813'),
			key: 'end_time',
			width: 150,
		},

		{
			title: $t('t_24_1745227839508'),
			key: 'create_time',
			width: 150,
		},
		{
			title: $t('t_8_1745215914610'),
			key: 'actions',
			fixed: 'right' as const,
			align: 'right',
			width: 200,
			render: (row: CertItem) => (
				<NSpace justify="end">
					<NButton size="tiny" strong secondary type="primary" class="table-action-btn" onClick={() => openViewModal(row)}>
						查看
					</NButton>
					<NButton size="tiny" strong secondary type="primary" class="table-action-btn" onClick={() => downloadExistingCert(row.id.toString())}>
						{$t('t_25_1745227838080')}
					</NButton>
					<NButton size="tiny" strong secondary type="error" class="table-action-btn-danger" onClick={() => handleDeleteCert(row)}>
						{$t('t_12_1745215914312')}
					</NButton>
				</NSpace>
			),
		},
	]

	/**
	 * 根据证书的到期天数确定行的 CSS 类名。
	 * @param row 当前行的数据对象，类型为 CertItem。
	 * @returns 返回一个字符串，表示行的 CSS 类名。
	 *          - 'bg-red-500/10'：如果证书已过期 (endDay <= 0)。
	 *          - 'bg-orange-500/10'：如果证书将在30天内过期 (0 < endDay < 30)。
	 *          - 空字符串：其他情况。
	 */
	const getRowClassName = (row: CertItem): string => {
		const endDay = calculateRemainingDays(row)

		// 如果无法计算剩余天数，不应用特殊样式
		if (endDay === null) {
			return ''
		}

		if (endDay <= 0) {
			return 'bg-red-500/10' // Tailwind class for light red background
		}
		if (endDay < 30) {
			return 'bg-orange-500/10' // Tailwind class for light orange background
		}
		return '' // 默认情况下没有额外的类
	}

	// 表格实例
	const { TableComponent, PageComponent, loading, param, data, fetch } = useTable<CertItem, CertListParams>({
		config: createColumns(),
		request: fetchCertList,
		defaultValue: { p: 1, limit: 10, search: '', status: 0 },
		alias: { page: 'p', pageSize: 'limit' },
		watchValue: ['p', 'limit', 'status'],
		storage: 'certManagePageSize',
		rowKey: (row) => row.id.toString(),
	})

	// 搜索实例
	const { SearchComponent } = useSearch({
		onSearch: (value) => {
			param.value.search = value
			fetch()
		},
	})

	// 监听筛选状态变化
	watch(
		() => statusFilterRef.value,
		(newStatus) => {
			param.value.status = newStatus === null ? 0 : newStatus
		}
	)

	/**
	 * @description 打开申请证书弹窗
	 */
	const openApplyModal = () => {
		useModal({
			title: '申请证书',
			area: 700,
			component: () => {
				const { ApplyCertForm } = useApplyCertController()
				return <ApplyCertForm labelPlacement="top" />
			},
			footer: true,
			onUpdateShow: (show) => {
				if (!show) fetch()
				resetApplyCertForm()
			},
		})
	}

	/**
	 * @description 打开上传证书弹窗
	 */
	const openUploadModal = () => {
		useModal({
			title: $t('t_13_1745227838275'),
			area: 600,
			component: () => {
				const { UploadCertForm } = useUploadCertController()
				return <UploadCertForm labelPlacement="top" />
			},
			footer: true,
			onUpdateShow: (show) => {
				if (!show) fetch()
				resetUploadForm()
			},
		})
	}

	/**
	 * @description 在当前页面直接打开 CA 授权管理弹窗
	 */
	const openCAManageModal = () => {
		useModal({
			title: $t('t_0_1747903670020'),
			component: CAManageModal,
			area: 780,
		})
	}

	/**
	 * @description 删除证书
	 * @param {CertItem} cert - 证书对象
	 */
	const handleDeleteCert = async ({ id }: CertItem) => {
		useDialog({
			title: $t('t_29_1745227838410'),
			content: $t('t_30_1745227841739'),
			onPositiveClick: async () => {
				try {
					await deleteExistingCert(id.toString())
					await fetch()
				} catch (error) {
					handleError(error)
				}
			},
		})
	}

	/**
	 * @description 打开查看证书弹窗
	 * @param {CertItem} cert - 证书对象
	 */
	const openViewModal = (cert: CertItem) => {
		useModal({
			title: '查看证书信息',
			area: 600,
			component: () => {
				const { ViewCertForm } = useViewCertController(cert)
				return <ViewCertForm labelPlacement="top" />
			},
			footer: false,
		})
	}

	onMounted(() => fetch())

	return {
		loading,
		TableComponent,
		PageComponent,
		SearchComponent,
		getRowClassName,
		openUploadModal,
		openApplyModal,
		openCAManageModal,
		openViewModal,
		checkedRowKeysRef,
		handleCheck,
		batchActionRef,
		handleBatchAction,
		statusFilterRef,
	}
}

/**
 * @description 上传证书控制器
 */
export const useUploadCertController = () => {
	const { open: openLoad, close: closeLoad } = useLoadingMask({ text: $t('t_0_1746667592819') })
	// 表单实例
	const { example, component, loading, fetch } = useForm({
		config: [
			useFormTextarea($t('t_34_1745227839375'), 'cert', { placeholder: $t('t_35_1745227839208'), rows: 6 }),
			useFormTextarea($t('t_36_1745227838958'), 'key', { placeholder: $t('t_37_1745227839669'), rows: 6 }),
		],
		request: uploadNewCert,
		defaultValue: uploadForm,
		rules: {
			cert: [{ required: true, message: $t('t_35_1745227839208'), trigger: 'input' }],
			key: [{ required: true, message: $t('t_37_1745227839669'), trigger: 'input' }],
		},
	})

	// 关联确认按钮
	confirm(async (close) => {
		try {
			openLoad()
			await fetch()
			close()
		} catch (error) {
			handleError(error)
		} finally {
			closeLoad()
		}
	})

	return {
		UploadCertForm: component,
		example,
		loading,
		fetch,
	}
}

/**
 * @description 申请证书控制器
 */
export const useApplyCertController = () => {
	const { useFormInput } = useFormHooks()
	const { loading: setModalLoading } = useModalHooks()
	const applyLogs = ref('')
	const isApplying = ref(false)

	// CA 选项（固定常用 CA，弹窗为函数式组件上下文，无法依赖 onMounted 异步加载）
	const CA_LABELS: Record<string, string> = {
		letsencrypt: "Let's Encrypt",
		zerossl: 'ZeroSSL',
		buypass: 'BuyPass',
		litessl: 'LiteSSL',
		google: 'Google Trust Services',
		sslcom: 'SSL.com',
	}
	const caOptions = ref<Array<{ label: string; value: string; icon: string }>>(
		Object.entries(CA_LABELS).map(([value, label]) => ({ label, value, icon: `cert-${value}` }))
	)
	// CA 选项渲染（图标 + 文字，与工作流申请节点一致）
	const renderCALabel = (option: { label: string; icon?: string }) => (
		<NFlex align="center">
			<SvgIcon icon={option.icon || 'cert-custom'} size="2rem" />
			<NText>{option.label}</NText>
		</NFlex>
	)
	const renderCATag = ({ option }: { option: { label: string; icon?: string } }) => renderCALabel(option)

	// 邮箱回显：从 ACME 账号（授权管理）拉取已有邮箱作为候选，并记住上次使用的邮箱
	const EMAIL_STORAGE_KEY = 'allinssl_apply_email'
	const emailOptions = ref<Array<{ label: string; value: string }>>([])
	const loadingEmails = ref(false)
	const loadEmails = async () => {
		// 先回显上次使用的邮箱
		try {
			const saved = localStorage.getItem(EMAIL_STORAGE_KEY)
			if (saved && !applyForm.value.email) applyForm.value.email = saved
		} catch { /* ignore */ }
		loadingEmails.value = true
		try {
			const { data } = await getEabList({ ca: '', p: 1, limit: 1000 }).fetch()
			const emails: string[] = []
			data?.forEach((item) => {
				if (item.email && !emails.includes(item.email)) emails.push(item.email)
			})
			emailOptions.value = emails.map((email) => ({ label: email, value: email }))
			// 没有历史邮箱时，默认回显第一个已注册账号的邮箱
			if (!applyForm.value.email && emails.length > 0) {
				applyForm.value.email = emails[0]
			}
		} catch (error) {
			console.error('加载账号邮箱失败:', error)
		} finally {
			loadingEmails.value = false
		}
	}
	loadEmails()

	// 表单渲染配置（根据验证方式动态显示）
	const config = computed(() => [
		useFormInput('域名', 'domains', {
			placeholder: '支持泛域名（DNS 验证），多个域名用逗号分隔',
			allowInput: noSideSpace,
			onInput: (val: string) => {
				applyForm.value.domains = val.replace(/，/g, ',').replace(/;/g, ',')
			},
		}),
		{
			type: 'custom' as const,
			render: () => (
				<NFormItem label="验证方式" path="verify_method">
					<div class="w-full">
						<NRadioGroup v-model:value={applyForm.value.verify_method}>
							<NRadio value="dns">DNS 验证（支持泛域名）</NRadio>
							<NRadio value="http">HTTP 文件验证（不支持泛域名）</NRadio>
						</NRadioGroup>
						{applyForm.value.verify_method === 'http' && (
							<NText depth={3} class="block text-[1.2rem] leading-[1.6]">
								standalone 模式：申请时临时监听 80 端口响应验证请求，请确保 80 端口未被占用（Docker 部署需映射 80 端口）
							</NText>
						)}
					</div>
				</NFormItem>
			),
		},
		...(applyForm.value.verify_method === 'http'
			? []
			: [
					{
						type: 'custom' as const,
						render: () => (
							<DnsProviderSelect
								type="dns"
								path="provider_id"
								value={applyForm.value.provider_id}
								valueType="value"
								isAddMode={true}
								{...{
									'onUpdate:value': (val: { value: string; type: string }) => {
										applyForm.value.provider_id = val.value
										applyForm.value.provider = val.type
									},
								}}
							/>
						),
					},
				]),
		{
			type: 'custom' as const,
			render: () => (
				<NGrid cols={24}>
					<NFormItemGi span={12} label="证书颁发机构" path="ca">
						<NSelect
							v-model:value={applyForm.value.ca}
							options={caOptions.value}
							renderLabel={renderCALabel}
							renderTag={renderCATag}
							placeholder="选择 CA"
						/>
					</NFormItemGi>
					<NFormItemGi span={12} label="密钥算法" path="algorithm">
						<NSelect
							v-model:value={applyForm.value.algorithm}
							options={[
								{ label: 'RSA2048', value: 'RSA2048' },
								{ label: 'RSA3072', value: 'RSA3072' },
								{ label: 'RSA4096', value: 'RSA4096' },
								{ label: 'EC256', value: 'EC256' },
								{ label: 'EC384', value: 'EC384' },
							]}
						/>
					</NFormItemGi>
				</NGrid>
			),
		},
		{
			type: 'custom' as const,
			render: () => (
				<NGrid cols={24}>
					<NFormItemGi span={12} label="邮箱" path="email">
						<NSelect
							v-model:value={applyForm.value.email}
							options={emailOptions.value}
							placeholder="选择或输入 ACME 账户邮箱"
							filterable
							tag
							clearable
							loading={loadingEmails.value}
						/>
					</NFormItemGi>
					<NFormItemGi span={12} label="EAB ID（ZeroSSL/Google 需要）" path="eabId">
						<NInput v-model:value={applyForm.value.eabId as string} placeholder="可选" allowInput={noSideSpace} />
					</NFormItemGi>
				</NGrid>
			),
		},
		...(isApplying.value || applyLogs.value
			? [
					{
						type: 'custom' as const,
						render: () => (
							<NFormItem label="申请日志">
								<div class="max-h-[20rem] w-full overflow-auto rounded border border-[var(--border-color)] bg-[var(--card-color)] p-3">
									<pre class="whitespace-pre-wrap break-all text-[1.2rem] leading-[1.6]">{applyLogs.value || '正在启动申请任务…'}</pre>
								</div>
							</NFormItem>
						),
					},
				]
			: []),
	])

	// 表单实例
	const { example, component } = useForm({
		config,
		defaultValue: applyForm,
		rules: {
			domains: [{ required: true, message: '请输入域名', trigger: 'input' }],
			email: [
				{ required: true, message: '请输入邮箱', trigger: 'input' },
				{ pattern: /^[^\s@]+@[^\s@]+\.[^\s@]+$/, message: '邮箱格式不正确', trigger: 'input' },
			],
		},
	})

	// 关联确认按钮
	confirm(async (close) => {
		try {
			await example.value?.validate()
		} catch {
			// 表单校验失败由 Naive UI 行内提示，无需额外弹错
			return
		}
		isApplying.value = true
		applyLogs.value = '正在连接证书颁发机构…'
		setModalLoading(true)
		try {
			await applyNewCert(applyForm.value, (logs) => {
				applyLogs.value = logs
			})
			setModalLoading(false)
			close()
		} catch (error) {
			handleError(error)
			isApplying.value = false
		} finally {
			setModalLoading(false)
		}
	})

	return {
		ApplyCertForm: component,
		example,
	}
}

/**
 * @description 查看证书控制器
 * @param {CertItem} cert - 证书对象
 */
export const useViewCertController = (cert: CertItem) => {
	/**
	 * @description 复制文本到剪贴板
	 * @param {string} text - 要复制的文本
	 */
	const copyToClipboard = async (text: string) => {
		const message = useMessage()
		try {
			await navigator.clipboard.writeText(text)
			message.success('复制成功')
		} catch (error) {
			// 降级方案：使用传统的复制方法
			try {
				const textArea = document.createElement('textarea')
				textArea.value = text
				document.body.appendChild(textArea)
				textArea.select()
				document.execCommand('copy')
				document.body.removeChild(textArea)
				message.success('复制成功')
			} catch (error) {
				message.error('复制失败')
			}
		}
	}

	// 合并证书内容（cert + issuer_cert）
	// const combinedCert = cert.cert + (cert.issuer_cert ? '\n' + cert.issuer_cert : '')
	const combinedCert = cert.cert

	// 表单实例
	const { component } = useForm({
		config: [
			useFormTextarea(
				$t('t_34_1745227839375'),
				'cert',
				{ placeholder: '', rows: 8, readonly: true },
				{},
				{
					suffix: [
						() => (
							<NButton size="tiny" type="primary" ghost onClick={() => copyToClipboard(combinedCert)}>
								{$t('t_4_1747984130327')}
							</NButton>
						),
					],
				},
			),
			useFormTextarea(
				$t('t_36_1745227838958'),
				'key',
				{ placeholder: '', rows: 8, readonly: true },
				{},
				{
					suffix: [
						() => (
							<NButton size="tiny" type="primary" ghost onClick={() => copyToClipboard(cert.key)}>
								{$t('t_4_1747984130327')}
							</NButton>
						),
					],
				},
			),
		],
		defaultValue: {
			cert: combinedCert,
			key: cert.key,
		},
	})

	return {
		ViewCertForm: component,
	}
}
