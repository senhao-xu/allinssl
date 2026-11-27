package apply

import (
	"ALLinSSL/backend/public"
	"fmt"
	"time"
)

// ApplyManual 独立申请证书（不经过自动化流程），强制重新签发。
// cfg 参数与工作流申请节点一致，额外支持：
//   - verify_method: 验证方式，"dns"（默认）或 "http"
//   - webroot_path:  HTTP 验证时的网站根目录
//   - provider / provider_id: DNS 验证时的授权配置（HTTP 验证时不传）
//
// 返回与 Apply 一致的证书数据 map，证书会保存到证书库（来源标记为 workflow）。
func ApplyManual(cfg map[string]any, logger *public.Logger) (map[string]any, error) {
	cfg["force_new"] = true
	if _, ok := cfg["_runId"]; !ok {
		cfg["_runId"] = fmt.Sprintf("manual-%d", time.Now().UnixNano())
	}
	return Apply(cfg, logger)
}
