package api

import (
	"ALLinSSL/backend/internal/cert/apply"
	"ALLinSSL/backend/public"

	"github.com/gin-gonic/gin"
)

// ApplyCertManual 独立申请证书（不经过自动化流程），证书直接保存到证书库
func ApplyCertManual(c *gin.Context) {
	// 前端统一以 x-www-form-urlencoded 提交，与代码库其他接口一致使用 c.Bind（自动兼容 form/JSON）
	var form struct {
		Email        string `form:"email" json:"email"`
		Domains      string `form:"domains" json:"domains"`
		CA           string `form:"ca" json:"ca"`
		Algorithm    string `form:"algorithm" json:"algorithm"`
		Provider     string `form:"provider" json:"provider"`
		ProviderID   any    `form:"provider_id" json:"provider_id"`
		VerifyMethod string `form:"verify_method" json:"verify_method"`
		EabID        any    `form:"eabId" json:"eabId"`
		EndDay       any    `form:"end_day" json:"end_day"`
		MaxWait      any    `form:"max_wait" json:"max_wait"`
		Proxy        string `form:"proxy" json:"proxy"`
	}
	if err := c.Bind(&form); err != nil {
		public.FailMsg(c, err.Error())
		return
	}
	if form.Email == "" {
		public.FailMsg(c, "邮箱不能为空")
		return
	}
	if form.Domains == "" {
		public.FailMsg(c, "域名不能为空")
		return
	}
	ca := form.CA
	if ca == "" {
		ca = "Let's Encrypt"
	}
	cfg := map[string]any{
		"email":         form.Email,
		"domains":       form.Domains,
		"ca":            ca,
		"algorithm":     form.Algorithm,
		"provider":      form.Provider,
		"provider_id":   form.ProviderID,
		"verify_method": form.VerifyMethod,
		"eabId":         form.EabID,
		"end_day":       form.EndDay,
		"max_wait":      form.MaxWait,
		"proxy":         form.Proxy,
	}
	logger, err := public.NewLogger("data/logs/cert_apply.log")
	if err != nil {
		public.FailMsg(c, err.Error())
		return
	}
	defer logger.Close()

	result, err := apply.ApplyManual(cfg, logger)
	if err != nil {
		logger.Error("手动申请证书失败，域名: " + form.Domains + "，原因: " + err.Error())
		public.FailMsg(c, err.Error())
		return
	}
	logger.Info("手动申请证书成功，域名: " + form.Domains)
	public.SuccessData(c, result, 0)
}
