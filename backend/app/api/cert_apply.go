package api

import (
	"ALLinSSL/backend/internal/cert/apply"
	"ALLinSSL/backend/public"
	"strings"

	"github.com/gin-gonic/gin"
)

// ApplyCertManual 独立申请证书（不经过自动化流程），证书直接保存到证书库
func ApplyCertManual(c *gin.Context) {
	// 兼容两种请求体：JSON 与 x-www-form-urlencoded（前端 axios 统一提交表单编码）。
	// 注意不能使用 gin 结构体绑定：gin v1.10 表单绑定不支持 interface{} 字段，
	// 会返回 "unknown type" 错误。
	cfg := map[string]any{}
	if strings.Contains(c.GetHeader("Content-Type"), "application/json") {
		if err := c.ShouldBindJSON(&cfg); err != nil {
			public.FailMsg(c, err.Error())
			return
		}
	} else {
		if err := c.Request.ParseForm(); err != nil {
			public.FailMsg(c, err.Error())
			return
		}
		for k, v := range c.Request.PostForm {
			if len(v) > 0 {
				cfg[k] = v[0]
			}
		}
	}
	email, _ := cfg["email"].(string)
	if email == "" {
		public.FailMsg(c, "邮箱不能为空")
		return
	}
	domains, _ := cfg["domains"].(string)
	if domains == "" {
		public.FailMsg(c, "域名不能为空")
		return
	}
	if ca, _ := cfg["ca"].(string); ca == "" {
		cfg["ca"] = "Let's Encrypt"
	}
	logger, err := public.NewLogger("data/logs/cert_apply.log")
	if err != nil {
		public.FailMsg(c, err.Error())
		return
	}
	defer logger.Close()

	result, err := apply.ApplyManual(cfg, logger)
	if err != nil {
		logger.Error("手动申请证书失败，域名: " + domains + "，原因: " + err.Error())
		public.FailMsg(c, err.Error())
		return
	}
	logger.Info("手动申请证书成功，域名: " + domains)
	public.SuccessData(c, result, 0)
}
