import { AxiosResponseData } from './public'

/** 证书列表请求参数 */
export interface CertListParams {
	p?: number
	limit?: number
	search?: string
	status?: number
}

/** 证书项 */
export interface CertItem {
	cert: string
	create_time: string
	domains: string
	end_day: string
	end_time: string
	history_id: string
	id: number
	issuer: string
	issuer_cert: string
	key: string
	sha256: string
	source: string
	start_time: string
	update_time: string
	workflow_id: string
}

/** 证书列表响应 */
export interface CertListResponse extends AxiosResponseData {
	data: CertItem[]
}

/** 申请证书请求参数 */
export interface ApplyCertParams {
	email: string
	domains: string
	ca?: string
	algorithm?: string
	provider?: string
	provider_id?: string | number
	/** 验证方式：dns 或 http（standalone，临时监听 80 端口） */
	verify_method?: 'dns' | 'http'
	eabId?: string | number
	end_day?: number
	max_wait?: number
	proxy?: string
}

/** 申请证书响应 */
export interface ApplyCertResponse extends AxiosResponseData {
	data: {
		task_id: string
	}
}

/** 手动申请证书任务日志请求 */
export interface ApplyCertLogParams {
	task_id: string
}

/** 手动申请证书任务日志响应 */
export interface ApplyCertLogResponse extends AxiosResponseData {
	data: {
		task_id: string
		logs: string
		done: boolean
		success?: boolean
		error?: string
	}
}

/** 上传证书请求参数 */
export interface UploadCertParams {
	cert: string
	key: string
}

/** 上传证书响应 */
export interface UploadCertResponse extends AxiosResponseData {
	data: string
}

/** 删除证书请求参数 */
export interface DeleteCertParams {
	id: string
}

/** 删除证书响应 */
export interface DeleteCertResponse extends AxiosResponseData {
	data: null
}

/** 下载证书请求参数 */
export interface DownloadCertParams {
	id: string
}

/** 下载证书响应 */
export interface DownloadCertResponse extends AxiosResponseData {
	data: string
}

/**
 * @description 商业证书产品条目类型
 */
export interface ProductItem {
	pid: number
	brand: string
	type: string
	add_price: number
	other_price: number
	title: string
	code: string
	num: number
	price: number
	discount: number
	ipssl?: number
	state: number
	install_price: number
	src_price: number
}

/**
 * @description 商业证书产品按类型分类的集合
 */
export interface ProductsType {
	dv: ProductItem[]
	ov: ProductItem[]
	ev: ProductItem[]
}

/**
 * @description 免费证书产品条目类型
 */
export interface FreeProductItem {
	pid: number
	brand: string
	type: string
	title: string
	code: string
	num: number
	valid_days: number
	desc?: string
	features: string[]
}
