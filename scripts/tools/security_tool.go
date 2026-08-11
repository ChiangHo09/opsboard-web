// Package main 提供安全加固配套的运维工具。
//
// @file scripts/tools/security_tool.go
// @description 辅助生成超级密码密文、用户密码哈希等。
package main

import (
	"bufio"
	"fmt"
	"os"
	"strings"

	"opsboard-backend/utility"
)

func main() {
	reader := bufio.NewReader(os.Stdin)

	fmt.Println("========================================")
	fmt.Println("   OpsBoard 安全运维辅助工具 (v1.0)   ")
	fmt.Println("========================================")
	fmt.Println("1. 生成 AES 加密密文 (用于超级密码/IP配置)")
	fmt.Println("2. 生成 Argon2id 密码哈希 (用于数据库重置)")
	fmt.Println("3. 退出")
	fmt.Print("\n请选择操作 [1-3]: ")

	choice, _ := reader.ReadString('\n')
	choice = strings.TrimSpace(choice)

	switch choice {
	case "1":
		fmt.Print("请输入要加密的原始明文: ")
		plain, _ := reader.ReadString('\n')
		plain = strings.TrimSpace(plain)

		fmt.Print("请输入自定义加密密钥 (Key): ")
		key, _ := reader.ReadString('\n')
		key = strings.TrimSpace(key)

		cipher, err := utility.AESEncrypt(plain, key)
		if err != nil {
			fmt.Printf("错误: %v\n", err)
		} else {
			fmt.Printf("\n[密文生成成功]\n%s\n", cipher)
			fmt.Println("\n请将上方密文复制到 config.yaml 的 security.super_password 字段。")
			fmt.Println("(注: 现在使用 SHA-256 派生密钥，与 runtime AESDecrypt 一致)")
		}

	case "2":
		fmt.Print("请输入要生成的原始密码: ")
		pwd, _ := reader.ReadString('\n')
		pwd = strings.TrimSpace(pwd)

		hash, err := utility.HashPassword(pwd)
		if err != nil {
			fmt.Printf("错误: %v\n", err)
		} else {
			fmt.Printf("\n[密码哈希生成成功]\n%s\n", hash)
			fmt.Println("\n请将上方哈希串直接用于数据库 users 表的 password 字段更新。")
		}

	case "3":
		fmt.Println("退出工具。")
		return

	default:
		fmt.Println("无效选择。")
	}
}
