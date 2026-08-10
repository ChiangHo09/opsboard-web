// @file internal/logic/security/security_test.go
// @description RotateKeys 注册表驱动迁移的集成测试。
// 覆盖：旧密钥加密的 servers.ip_address 在配置 oldKeys + 更换 customKey 后被迁移到新主密钥。

package security

import (
	"context"
	"fmt"
	"os"
	"path/filepath"
	"testing"

	"opsboard-backend/internal/dao"
	"opsboard-backend/internal/model/do"
	"opsboard-backend/utility"

	_ "github.com/gogf/gf/contrib/drivers/mysql/v2"
	"github.com/gogf/gf/v2/frame/g"
	"github.com/gogf/gf/v2/os/gcfg"
	"github.com/gogf/gf/v2/os/gtime"
)

// loadConfig 用临时 config.yaml 覆盖全局配置适配器，返回恢复函数。
func loadConfig(t *testing.T, content string) func() {
	t.Helper()
	dir := t.TempDir()
	if err := os.WriteFile(filepath.Join(dir, "config.yaml"), []byte(content), 0o600); err != nil {
		t.Fatalf("写入临时 config.yaml 失败: %v", err)
	}
	adapter, err := gcfg.NewAdapterFile(filepath.Join(dir, "config.yaml"))
	if err != nil {
		t.Fatalf("创建配置适配器失败: %v", err)
	}
	prev := g.Cfg().GetAdapter()
	g.Cfg().SetAdapter(adapter)
	return func() { g.Cfg().SetAdapter(prev) }
}

// TestRotateKeys_MigrateServerIP 验证 servers.ip_address 由旧密钥迁移到当前主密钥。
func TestRotateKeys_MigrateServerIP(t *testing.T) {
	oldKey := "rotate-test-old-key"

	ctx := context.Background()

	// 读取当前环境数据库连接串与真实主密钥（来自项目 manifest/config/config.yaml），
	// 既避免硬编码凭据，也让共享测试库中已用真实 customKey 加密的既有数据被识别为
	// "已是当前密钥"而非误判为失败。
	dbLink := g.Cfg().MustGet(ctx, "database.default.link").String()
	mainKey := g.Cfg().MustGet(ctx, "security.customKey").String()
	if dbLink == "" || mainKey == "" {
		t.Fatal("未读取到 database.default.link / security.customKey，请确认测试运行环境已加载项目配置")
	}

	restoreCfg := loadConfig(t, fmt.Sprintf(`
database:
  default:
    link: "%s"
    type: "mysql"
    debug: false
security:
  customKey: "%s"
  oldKeys:
    - "%s"
`, dbLink, mainKey, oldKey))
	defer restoreCfg()

	// 保证 customer / server 名称唯一，避免与既有数据冲突
	uniq := fmt.Sprintf("rot-%d", gtime.TimestampNano())
	customerID, err := insertTestCustomer(ctx, uniq)
	if err != nil {
		t.Fatalf("插入测试客户失败: %v", err)
	}
	defer func() {
		_, _ = dao.Customers.Ctx(ctx).Where(dao.Customers.Columns().CustomerId, customerID).Delete()
	}()

	// 用一个"旧密钥"加密 IP 后插入服务器
	oldEncrypted, err := utility.AESEncrypt("192.168.50.100", oldKey)
	if err != nil {
		t.Fatalf("旧密钥加密失败: %v", err)
	}
	serverID, err := insertTestServer(ctx, customerID, uniq, oldEncrypted)
	if err != nil {
		t.Fatalf("插入测试服务器失败: %v", err)
	}
	defer func() {
		_, _ = dao.Servers.Ctx(ctx).Where(dao.Servers.Columns().ServerId, serverID).Delete()
	}()

	// 断言前置条件：测试行用旧密钥加密，主密钥（真实 customKey）应解不开，
	// 证明该行确实处于"待迁移"状态。
	if _, err := utility.AESDecrypt(oldEncrypted, mainKey); err == nil {
		t.Fatal("前置条件异常：主密钥不应能解开由旧密钥加密的测试行密文")
	}

	result, err := New().RotateKeys(ctx)
	if err != nil {
		t.Fatalf("RotateKeys 失败: %v", err)
	}
	if result.Migrated < 1 {
		t.Errorf("期望至少迁移 1 条 servers.ip_address，实际 Migrated=%d", result.Migrated)
	}
	// 注：本共享测试库存在若干用未知密钥加密的既有数据，RotateKeys 会将其计为
	// Failed 但不会改动（安全设计）。因此不对 Failed 做绝对断言，核心验证交给
	// 下方"测试行迁移后可解"断言，它直接证明迁移路径正确。
	t.Logf("RotateKeys 统计: Total=%d Migrated=%d AlreadyCurrent=%d Failed=%d",
		result.Total, result.Migrated, result.AlreadyCurrent, result.Failed)

	// 断言迁移后库中密文可用"新主密钥"解密
	row, err := dao.Servers.Ctx(ctx).
		Fields(dao.Servers.Columns().IpAddress).
		Where(dao.Servers.Columns().ServerId, serverID).
		One()
	if err != nil || row.IsEmpty() {
		t.Fatalf("查询迁移后服务器失败: %v", err)
	}
	stored := row[dao.Servers.Columns().IpAddress].String()
	decrypted, err := utility.AESDecrypt(stored, mainKey)
	if err != nil {
		t.Fatalf("迁移后应可用当前主密钥解密，实际失败: %v", err)
	}
	if decrypted != "192.168.50.100" {
		t.Errorf("期望明文 192.168.50.100，实际 %q", decrypted)
	}
}

func insertTestCustomer(ctx context.Context, uniq string) (uint, error) {
	res, err := dao.Customers.Ctx(ctx).Data(do.Customers{
		CustomerName: uniq,
	}).Insert()
	if err != nil {
		return 0, err
	}
	id, err := res.LastInsertId()
	return uint(id), err
}

func insertTestServer(ctx context.Context, customerID uint, name string, ipEncrypted string) (uint, error) {
	res, err := dao.Servers.Ctx(ctx).Data(do.Servers{
		CustomerId: customerID,
		ServerName: name,
		IpAddress:  ipEncrypted,
	}).Insert()
	if err != nil {
		return 0, err
	}
	id, err := res.LastInsertId()
	return uint(id), err
}
