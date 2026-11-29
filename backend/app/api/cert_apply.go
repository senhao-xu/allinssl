package api

import (
	"ALLinSSL/backend/internal/cert/apply"
	"ALLinSSL/backend/public"
	"bytes"
	"fmt"
	"strings"
	"sync"
	"time"

	"github.com/gin-gonic/gin"
)

const manualApplyLogLimit = 512 * 1024

type manualApplyTask struct {
	mu        sync.Mutex
	log       bytes.Buffer
	createdAt time.Time
	done      bool
	err       error
}

func (t *manualApplyTask) Write(p []byte) (int, error) {
	t.mu.Lock()
	defer t.mu.Unlock()
	if t.log.Len()+len(p) > manualApplyLogLimit {
		remaining := manualApplyLogLimit - t.log.Len()
		if remaining > 0 {
			_, _ = t.log.Write(p[:remaining])
		}
		return len(p), nil
	}
	return t.log.Write(p)
}

func (t *manualApplyTask) snapshot() (string, bool, error) {
	t.mu.Lock()
	defer t.mu.Unlock()
	return t.log.String(), t.done, t.err
}

func (t *manualApplyTask) finish(err error) {
	t.mu.Lock()
	t.err, t.done = err, true
	t.mu.Unlock()
}

var manualApplyTasks = struct {
	sync.Mutex
	tasks map[string]*manualApplyTask
}{tasks: make(map[string]*manualApplyTask)}

func getManualApplyTask(id string) *manualApplyTask {
	manualApplyTasks.Lock()
	defer manualApplyTasks.Unlock()
	task := manualApplyTasks.tasks[id]
	if task == nil {
		return nil
	}
	if task.done && time.Since(task.createdAt) > 30*time.Minute {
		delete(manualApplyTasks.tasks, id)
		return nil
	}
	return task
}

// ApplyCertManual starts a certificate application and immediately returns a task ID.
func ApplyCertManual(c *gin.Context) {
	cfg, err := parseManualApplyConfig(c)
	if err != nil {
		public.FailMsg(c, err.Error())
		return
	}

	id := fmt.Sprintf("apply-%d", time.Now().UnixNano())
	task := &manualApplyTask{createdAt: time.Now()}
	manualApplyTasks.Lock()
	for taskID, oldTask := range manualApplyTasks.tasks {
		oldTask.mu.Lock()
		expired := oldTask.done && time.Since(oldTask.createdAt) > 30*time.Minute
		oldTask.mu.Unlock()
		if expired {
			delete(manualApplyTasks.tasks, taskID)
		}
	}
	manualApplyTasks.tasks[id] = task
	manualApplyTasks.Unlock()

	go func() {
		logger, logErr := public.NewLogger("data/logs/cert_apply.log")
		if logErr != nil {
			task.finish(logErr)
			return
		}
		defer logger.Close()
		logger.AddWriter(task)

		domains, _ := cfg["domains"].(string)
		logger.Info("开始手动申请证书，域名: " + domains)
		_, applyErr := apply.ApplyManual(cfg, logger)
		if applyErr != nil {
			logger.Error("手动申请证书失败，域名: " + domains + "，原因: " + applyErr.Error())
		} else {
			logger.Info("手动申请证书成功，域名: " + domains)
		}
		task.finish(applyErr)
	}()

	public.SuccessData(c, gin.H{"task_id": id}, 0)
}

// GetManualApplyLog returns incremental application logs and final result/error.
func GetManualApplyLog(c *gin.Context) {
	var form struct {
		TaskID string `form:"task_id" json:"task_id"`
	}
	if err := c.Bind(&form); err != nil {
		public.FailMsg(c, err.Error())
		return
	}
	id := form.TaskID
	if id == "" {
		public.FailMsg(c, "task_id 不能为空")
		return
	}
	task := getManualApplyTask(id)
	if task == nil {
		public.FailMsg(c, "申请任务不存在或已过期")
		return
	}
	logs, done, taskErr := task.snapshot()
	if taskErr != nil {
		public.SuccessData(c, gin.H{"task_id": id, "logs": logs, "done": done, "error": taskErr.Error(), "success": false}, 0)
		return
	}
	public.SuccessData(c, gin.H{"task_id": id, "logs": logs, "done": done, "success": done}, 0)
}

func parseManualApplyConfig(c *gin.Context) (map[string]any, error) {
	cfg := map[string]any{}
	if strings.Contains(c.GetHeader("Content-Type"), "application/json") {
		if err := c.ShouldBindJSON(&cfg); err != nil {
			return nil, err
		}
	} else {
		if err := c.Request.ParseForm(); err != nil {
			return nil, err
		}
		for key, values := range c.Request.PostForm {
			if len(values) > 0 {
				cfg[key] = values[0]
			}
		}
	}

	email, _ := cfg["email"].(string)
	if strings.TrimSpace(email) == "" {
		return nil, fmt.Errorf("邮箱不能为空")
	}
	domains, _ := cfg["domains"].(string)
	if strings.TrimSpace(domains) == "" {
		return nil, fmt.Errorf("域名不能为空")
	}
	if ca, _ := cfg["ca"].(string); ca == "" {
		cfg["ca"] = "Let's Encrypt"
	}
	return cfg, nil
}
