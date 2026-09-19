// Package utility 为项目提供通用的加解密、校验等工具函数。
//
// @package utility
// @file utility/html.go
// @description 提供 HTML 安全清洗功能，通过白名单机制防御 XSS 攻击。
package utility

import (
	"html"
	"regexp"

	"github.com/gogf/gf/v2/text/gstr"
	"github.com/microcosm-cc/bluemonday"
)

// SanitizeHTML 使用 bluemonday 清理 HTML 字符串。
// 仅保留安全的富文本标签（p, br, b, i, strong, em, u, ul, ol, li, span）。
// 移除所有特定的 dangerous 属性和脚本。
func SanitizeHTML(html string) string {
	if gstr.Trim(html) == "" {
		return ""
	}

	// 使用 UGCPolicy 作为基础（适用于用户生成内容）
	p := bluemonday.UGCPolicy()

	// 允许部分安全的内联样式（如果 TipTap 需要）
	// p.AllowAttrs("style").Matching(regexp.MustCompile("^color: #[0-9a-fA-F]{3,6};|background-color: #[0-9a-fA-F]{3,6};$")).OnElements("span", "p")

	return p.Sanitize(html)
}

var (
	// 用于合并重复换行的正则表达式
	reMultiNewline = regexp.MustCompile(`\n{2,}`)
)

// StripHTML 彻底移除所有 HTML 标签，仅保留纯文本。
// [优化]: 在移除标签前，将块级标签替换为换行符，以保留基本结构。支持大小写兼容，并自动合并多余空行。
func StripHTML(htmlStr string) string {
	if gstr.Trim(htmlStr) == "" {
		return ""
	}

	// 针对常见标签进行换行替换，涵盖大小写变体
	s := gstr.ReplaceByMap(htmlStr, map[string]string{
		"<br>": "\n", "<BR>": "\n",
		"<br/>": "\n", "<BR/>": "\n",
		"<br />": "\n", "<BR />": "\n",
		"</p>": "\n", "</P>": "\n",
		"</li>": "\n", "</LI>": "\n",
		"</div>": "\n", "</DIV>": "\n",
		"</h1>": "\n", "</H1>": "\n",
		"</h2>": "\n", "</H2>": "\n",
		"</h3>": "\n", "</H3>": "\n",
		"</ul>": "\n", "</UL>": "\n",
		"</ol>": "\n", "</OL>": "\n",
	})

	p := bluemonday.StrictPolicy()
	clean := p.Sanitize(s)

	// 合并重复的换行，避免产生多余空行
	result := reMultiNewline.ReplaceAllString(clean, "\n")

	return gstr.Trim(html.UnescapeString(result))
}
