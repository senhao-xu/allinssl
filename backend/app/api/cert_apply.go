package api

import (
	"ALLinSSL/backend/internal/cert/apply"
	"ALLinSSL/backend/public"

	"github.com/gin-gonic/gin"
)

// ApplyCertManual 独立申请证书（不经过自动化流程），证书直接保存到证书库
func ApplyCertManual(c *gin.Context) {
	var form map[string]any
	if err := c.ShouldBindJSON(&form); err != nil {
		public.FailMsg(c, err.Error())
		return
	}
	email, _ := form["email"].(string)
	if email == "" {
		public.FailMsg(c, "邮箱不能为空")
		return
	}
	domains, _ := form["domains"].(string)
	if domains == "" {
		public.FailMsg(c, "域名不能为空")
		return
	}
	ca, _ := form["ca"].(string)
	if ca == "" {
		form["ca"] = "Let's Encrypt"
	}
	logger, err := public.NewLogger("data/logs/cert_apply.log")
	if err != nil {
		public.FailMsg(c, err.Error())
		return
	}
	defer logger.Close()

	result, err := apply.ApplyManual(form, logger)
	if err != nil {
		logger.Error("手动申请证书失败，域名: " + domains + "，原因: " + err.Error())
		public.FailMsg(c, err.Error())
		return
	}
	logger.Info("手动申请证书成功，域名: " + domains)
	public.SuccessData(c, result, 0)
}
