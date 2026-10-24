// @file internal/logic/sql_tool/parser.go
// @description SQL 白名单解析器：注释剥离、多语句拆分、只读语句校验与单表可编辑性判定。
//   全部基于手写状态机实现，不依赖任何第三方 SQL 解析库。

package sql_tool

import (
	"strings"

	"opsboard-backend/internal/codes"
)

// tokenKind 词法单元类型。
type tokenKind int

const (
	tkWord   tokenKind = iota // 标识符/关键字（保留原文）
	tkString                  // 单引号/双引号/反引号字面量（保留原文含引号）
	tkSymbol                  // 符号（如 , ; ( ) . = 等）
)

// token 词法单元。
type token struct {
	kind tokenKind
	text string
}

// allowedHeadKeywords 语句首关键字白名单：查询与单表数据变更。
var allowedHeadKeywords = map[string]bool{
	"SELECT":  true,
	"WITH":    true,
	"EXPLAIN": true,
	"INSERT":  true,
	"UPDATE":  true,
	"DELETE":  true,
}

// forbiddenKeywords 黑名单关键字：语句任意位置命中（忽略字符串字面量）即拒绝，
// 覆盖事务控制、库对象维护与服务管理类语句。
// 注意：INSERT/UPDATE/DELETE/SET 已移出黑名单以支持数据变更（SET 是 UPDATE 的必需子句，
// 独立的 SET 语句会因首关键字不在白名单而被拒绝）。
var forbiddenKeywords = map[string]struct{}{
	"DROP": {}, "ALTER": {},
	"TRUNCATE": {}, "CREATE": {}, "RENAME": {}, "GRANT": {}, "REVOKE": {},
	"BEGIN": {}, "COMMIT": {}, "ROLLBACK": {}, "START": {}, "TRANSACTION": {},
	"CALL": {}, "DO": {}, "LOAD": {}, "INFILE": {}, "OUTFILE": {},
	"DUMPFILE": {}, "LOCK": {}, "UNLOCK": {}, "FLUSH": {}, "KILL": {},
	"SHUTDOWN": {}, "HANDLER": {}, "SAVEPOINT": {}, "PREPARE": {}, "EXECUTE": {},
	"OPTIMIZE": {}, "ANALYZE": {}, "REPAIR": {}, "USE": {}, "DESCRIBE": {},
	"SHOW": {}, "HELP": {},
}

// aggregateKeywords 聚合/窗口函数关键字：命中即判定结果不可编辑。
var aggregateKeywords = map[string]struct{}{
	"COUNT": {}, "SUM": {}, "AVG": {}, "MIN": {}, "MAX": {},
	"GROUP_CONCAT": {}, "BIT_AND": {}, "BIT_OR": {}, "BIT_XOR": {},
	"STD": {}, "STDDEV": {}, "STDDEV_POP": {}, "STDDEV_SAMP": {},
	"VAR_POP": {}, "VAR_SAMP": {}, "VARIANCE": {},
	"JSON_ARRAYAGG": {}, "JSON_OBJECTAGG": {}, "ROW_NUMBER": {},
	"RANK": {}, "DENSE_RANK": {}, "FIRST_VALUE": {}, "LAST_VALUE": {},
}

// clauseEndKeywords FROM 表名区域之后的子句起始关键字。
var clauseEndKeywords = map[string]bool{
	"WHERE": true, "GROUP": true, "HAVING": true, "ORDER": true,
	"LIMIT": true, "WINDOW": true, "FOR": true, "INTO": true, "PROCEDURE": true,
}

// joinKeywords 关系/集合类结构关键字：命中即判定不可编辑。
var joinKeywords = map[string]bool{
	"JOIN": true, "INNER": true, "LEFT": true, "RIGHT": true, "FULL": true,
	"CROSS": true, "OUTER": true, "UNION": true, "INTERSECT": true, "EXCEPT": true,
	"GROUP": true, "HAVING": true, "DISTINCT": true, "DISTINCTROW": true,
	"INTO": true, "PROCEDURE": true, "OVER": true, "WINDOW": true, "FOR": true,
}

// tokenize 将语句词法化：剥离注释，字面量记为整体 token，其余按标识符/符号切分。
// 处理反斜杠转义与双写引号转义；MySQL 版本注释（/*! ... */）内容会被执行，保留为活动 token。
func tokenize(stmt string) []token {
	runes := []rune(stmt)
	tokens := make([]token, 0, len(runes)/3+1)
	var buf strings.Builder

	flush := func() {
		if buf.Len() > 0 {
			tokens = append(tokens, token{kind: tkWord, text: buf.String()})
			buf.Reset()
		}
	}

	isWordChar := func(c rune) bool {
		return c == '_' || c == '$' || c >= '0' && c <= '9' ||
			c >= 'a' && c <= 'z' || c >= 'A' && c <= 'Z' ||
			c >= 0x80 // 允许非 ASCII 标识符（如中文表名）
	}

	for i := 0; i < len(runes); i++ {
		c := runes[i]
		switch {
		case isWordChar(c):
			buf.WriteRune(c)
		case c == '\'' || c == '"' || c == '`':
			flush()
			quote := c
			var lit strings.Builder
			lit.WriteRune(c)
			i++
			for i < len(runes) {
				// 单/双引号字符串内的反斜杠转义（MySQL 默认行为），反引号不适用
				if runes[i] == '\\' && quote != '`' && i+1 < len(runes) {
					lit.WriteRune(runes[i])
					lit.WriteRune(runes[i+1])
					i += 2
					continue
				}
				lit.WriteRune(runes[i])
				if runes[i] == quote {
					// 双写引号转义（'' / "" / ``）
					if i+1 < len(runes) && runes[i+1] == quote {
						lit.WriteRune(quote)
						i += 2
						continue
					}
					// 不额外前进：闭引号已写入，外层循环自增后正好停在其后一个字符
					break
				}
				i++
			}
			tokens = append(tokens, token{kind: tkString, text: lit.String()})
		case c == '-' && i+1 < len(runes) && runes[i+1] == '-' &&
			(i+2 >= len(runes) || runes[i+2] == ' ' || runes[i+2] == '\t' || runes[i+2] == '\n' || runes[i+2] == '\r'):
			// 行注释（MySQL 要求 -- 后跟空白）
			for i < len(runes) && runes[i] != '\n' {
				i++
			}
		case c == '#':
			for i < len(runes) && runes[i] != '\n' {
				i++
			}
		case c == '/' && i+1 < len(runes) && runes[i+1] == '*':
			isExecutable := i+2 < len(runes) && runes[i+2] == '!' // /*! ... */ 会被 MySQL 执行
			i += 2
			if isExecutable {
				i++ // 越过 '!'
			}
			for i+1 < len(runes) && !(runes[i] == '*' && runes[i+1] == '/') {
				if isExecutable {
					if runes[i] >= '0' && runes[i] <= '9' && i < len(runes) {
						// 跳过开头的版本号数字（如 40101）
						for i < len(runes) && runes[i] >= '0' && runes[i] <= '9' {
							i++
						}
						continue
					}
					if isWordChar(runes[i]) {
						buf.WriteRune(runes[i])
					} else {
						flush()
					}
				}
				i++
			}
			i++ // 越过 '/'（循环条件已消耗 '*'）
			flush()
			if !isExecutable {
				// 普通注释替换为空白，避免相邻词粘连
				tokens = append(tokens, token{kind: tkSymbol, text: " "})
			}
		case c == ';' || c == ',' || c == '(' || c == ')' || c == '.' || c == '=' ||
			c == '<' || c == '>' || c == '+' || c == '-' || c == '*' || c == '/' || c == '%':
			flush()
			tokens = append(tokens, token{kind: tkSymbol, text: string(c)})
		default:
			// 空白与其他符号：作为词边界
			flush()
		}
	}
	flush()
	return tokens
}

// isSpaceToken 判断是否为占位空白 token（注释剥离产物）。
func isSpaceToken(t token) bool {
	return t.kind == tkSymbol && t.text == " "
}

// compactTokens 去除占位空白 token。
func compactTokens(tokens []token) []token {
	out := make([]token, 0, len(tokens))
	for _, t := range tokens {
		if !isSpaceToken(t) {
			out = append(out, t)
		}
	}
	return out
}

// SplitStatements 去除 SQL 注释并按分号拆分多语句。
// 单引号/双引号/反引号字面量内的分号与注释起始符不参与拆分；
// 返回的语句均基于词法单元规范化重建（注释已剥离、空白已归一），空语句被丢弃。
func SplitStatements(input string) []string {
	tokens := tokenize(input)
	var (
		stmts   []string
		current []token
	)
	flush := func() {
		if len(current) > 0 {
			stmts = append(stmts, joinStmtTokens(current))
			current = nil
		}
	}
	for _, t := range tokens {
		if isSpaceToken(t) {
			continue
		}
		if t.kind == tkSymbol && t.text == ";" {
			flush()
			continue
		}
		current = append(current, t)
	}
	flush()
	return stmts
}

// joinStmtTokens 将词法单元重建为可执行的 SQL 语句。
// 常规 token 之间用空格分隔；但 MySQL 对空格的敏感点必须紧贴，否则语法报错：
//   - COUNT(*) 这类「括号内星号」：'('、'*'、')' 以及函数名与 '(' 之间均不加空格
//   - 限定名 'a.b' 的点号与两侧标识符紧贴
func joinStmtTokens(tokens []token) string {
	var b strings.Builder
	for i, t := range tokens {
		if i > 0 && !tightJoin(tokens, i) {
			b.WriteByte(' ')
		}
		b.WriteString(t.text)
	}
	return b.String()
}

// tightJoin 判断 tokens[i-1] 与 tokens[i] 之间是否需要紧贴（不加空格）。
func tightJoin(tokens []token, i int) bool {
	prev := tokens[i-1].text
	cur := tokens[i].text
	switch {
	case prev == "(" && cur == "*": // COUNT(*
		return true
	case prev == "*" && cur == ")": // *)
		return true
	case cur == "(" && i+1 < len(tokens) && tokens[i+1].text == "*": // COUNT(
		return true
	case prev == "." || cur == ".": // a.b
		return true
	default:
		return false
	}
}

// ValidateStatements 校验全部语句满足只读白名单：
// 首关键字仅允许 SELECT/WITH/EXPLAIN，EXPLAIN 后必须紧跟 SELECT/WITH，
// 且语句任意位置（字符串字面量除外）不得出现黑名单关键字。
// 返回首个命中的业务错误。
func ValidateStatements(input string) error {
	stmts := SplitStatements(input)
	if len(stmts) == 0 {
		return codes.WithDetail(codes.InvalidParams, "未解析到有效的 SQL 语句")
	}
	for _, stmt := range stmts {
		if err := validateOneStatement(stmt); err != nil {
			return err
		}
	}
	return nil
}

// validateOneStatement 校验单条语句：黑名单优先（含事务语句），再校验首关键字白名单；
// 数据变更语句额外限制写入目标必须是当前库。
func validateOneStatement(stmt string) error {
	tokens := tokenize(stmt)
	if len(tokens) == 0 {
		return codes.WithDetail(codes.InvalidParams, "存在空的 SQL 语句")
	}
	for _, t := range tokens {
		if t.kind != tkWord {
			continue
		}
		if _, bad := forbiddenKeywords[strings.ToUpper(t.text)]; bad {
			return codes.WithDetail(codes.SqlToolStatementRejected, t.text)
		}
	}
	head := tokens[0]
	headKey := strings.ToUpper(head.text)
	if head.kind != tkWord || !allowedHeadKeywords[headKey] {
		return codes.WithDetail(codes.SqlToolOnlySelect, head.text)
	}
	if headKey == "EXPLAIN" {
		rest := compactTokens(tokens[1:])
		if len(rest) == 0 || rest[0].kind != tkWord ||
			(!strings.EqualFold(rest[0].text, "SELECT") && !strings.EqualFold(rest[0].text, "WITH")) {
			return codes.WithDetail(codes.SqlToolOnlySelect, stmt)
		}
		return nil
	}
	if IsWriteStatement(stmt) {
		return validateWriteTargets(tokens)
	}
	// 只读语句禁止 FOR UPDATE 加锁（会阻塞其他会话）
	if hasForUpdate(tokens) {
		return codes.WithDetail(codes.SqlToolStatementRejected, "FOR UPDATE")
	}
	return nil
}

// hasForUpdate 判断语句是否包含 FOR UPDATE 加锁子句。
func hasForUpdate(tokens []token) bool {
	compact := compactTokens(tokens)
	for i := 0; i+1 < len(compact); i++ {
		if compact[i].kind != tkWord || compact[i+1].kind != tkWord {
			continue
		}
		if strings.EqualFold(compact[i].text, "FOR") && strings.EqualFold(compact[i+1].text, "UPDATE") {
			return true
		}
	}
	return false
}

// systemSchemaNames 系统库名集合（用于写目标校验）。
var systemSchemaNames = map[string]bool{
	"information_schema": true, "mysql": true, "performance_schema": true, "sys": true,
}

// validateWriteTargets 限制数据变更语句只能操作当前库：禁止系统库，
// 且带库前缀的限定名必须与当前连接的库一致（缓存未就绪时仅拦截系统库）。
func validateWriteTargets(tokens []token) error {
	tokens = compactTokens(tokens)
	currentDB := metaCache.DatabaseName()
	for i := 0; i+2 < len(tokens); i++ {
		if tokens[i+1].kind != tkSymbol || tokens[i+1].text != "." {
			continue
		}
		schema, ok := identName(tokens[i])
		if !ok {
			continue
		}
		if _, ok := identName(tokens[i+2]); !ok {
			continue
		}
		lower := strings.ToLower(schema)
		if isNumericIdent(lower) {
			continue // 数字字面量（如 1.5）不视为限定名
		}
		if systemSchemaNames[lower] {
			return codes.WithDetail(codes.SqlToolStatementRejected, schema)
		}
		if currentDB != "" && !strings.EqualFold(lower, currentDB) {
			return codes.WithDetail(codes.SqlToolStatementRejected, schema)
		}
	}
	return nil
}

// identName 提取标识符名称（普通词或反引号标识符），并去除包裹反引号。
func identName(t token) (string, bool) {
	switch t.kind {
	case tkWord:
		return t.text, true
	case tkString:
		if strings.HasPrefix(t.text, "`") && strings.HasSuffix(t.text, "`") && len(t.text) >= 2 {
			return strings.Trim(t.text, "`"), true
		}
	}
	return "", false
}

// isNumericIdent 判断标识符是否纯数字（用于排除 1.5 这类小数）。
func isNumericIdent(s string) bool {
	if s == "" {
		return false
	}
	for _, r := range s {
		if r < '0' || r > '9' {
			return false
		}
	}
	return true
}

// IsWriteStatement 判断单条语句是否为数据变更语句：
// 首关键字为 INSERT/UPDATE/DELETE，或 WITH 前缀且顶层出现变更关键字（MySQL 8 支持 WITH ... UPDATE/DELETE）。
func IsWriteStatement(stmt string) bool {
	tokens := compactTokens(tokenize(stmt))
	if len(tokens) == 0 || tokens[0].kind != tkWord {
		return false
	}
	switch strings.ToUpper(tokens[0].text) {
	case "INSERT", "UPDATE", "DELETE":
		return true
	case "WITH":
		depth := 0
		for i, t := range tokens {
			if t.kind == tkSymbol {
				switch t.text {
				case "(":
					depth++
				case ")":
					if depth > 0 {
						depth--
					}
				}
				continue
			}
			if t.kind != tkWord || depth > 0 {
				continue
			}
			w := strings.ToUpper(t.text)
			if w == "INSERT" || w == "DELETE" {
				return true
			}
			if w == "UPDATE" && i > 0 && !strings.EqualFold(tokens[i-1].text, "FOR") {
				return true
			}
		}
	}
	return false
}

// HasWriteStatement 判断输入中是否包含数据变更语句。
func HasWriteStatement(input string) bool {
	for _, stmt := range SplitStatements(input) {
		if IsWriteStatement(stmt) {
			return true
		}
	}
	return false
}

// DetectEditable 判断单条语句是否为「纯单表 SELECT」：
// 无 JOIN/UNION/子查询/聚合函数/GROUP BY/HAVING/DISTINCT/LIMIT INTO，
// FROM 后恰好一个 [db.]table 标识符（允许表别名），EXPLAIN/WITH 一律返回 ok=false。
// 命中时返回去除库前缀后的表名。
func DetectEditable(stmt string) (table string, ok bool) {
	tokens := compactTokens(tokenize(stmt))
	if len(tokens) < 2 || tokens[0].kind != tkWord || !strings.EqualFold(tokens[0].text, "SELECT") {
		return "", false
	}

	fromIdx := -1
	selectCount := 0
	parenDepth := 0
	exprColumn := false // SELECT 列表区出现括号（表达式列/子查询）

	for i, t := range tokens {
		if t.kind == tkSymbol {
			switch t.text {
			case "(":
				parenDepth++
				if fromIdx == -1 && parenDepth == 1 {
					exprColumn = true
				}
			case ")":
				if parenDepth > 0 {
					parenDepth--
				}
			case ",":
				// FROM 表名区域的顶层逗号 = 多表
				if fromIdx != -1 && parenDepth == 0 && inFromTableRegion(tokens, fromIdx, i) {
					return "", false
				}
			}
			continue
		}
		if t.kind != tkWord {
			continue
		}
		w := strings.ToUpper(t.text)
		if _, agg := aggregateKeywords[w]; agg {
			return "", false
		}
		if joinKeywords[w] {
			return "", false
		}
		switch w {
		case "SELECT":
			selectCount++ // 出现第二次即子查询
		case "FROM":
			if fromIdx == -1 && parenDepth == 0 {
				fromIdx = i
			}
		}
	}
	if selectCount > 1 || fromIdx == -1 || exprColumn {
		return "", false
	}

	// 解析 FROM 后的表名：[db.]table [AS] alias
	name, next, ok := parseFromTableName(tokens, fromIdx+1)
	if !ok {
		return "", false
	}
	// 表名之后必须直接进入子句或语句结束，不允许再出现表（逗号多表已拒，此处兜底）
	for i := next; i < len(tokens); i++ {
		t := tokens[i]
		if t.kind == tkWord && clauseEndKeywords[strings.ToUpper(t.text)] {
			break
		}
		if t.kind == tkWord && strings.EqualFold(t.text, name) {
			continue // 别名后兜底跳过（不应出现）
		}
		if t.kind == tkSymbol && (t.text == "(" || t.text == ",") {
			return "", false
		}
	}
	// 去除库前缀，跨库表由调用方结合元数据缓存判定不可编辑
	if idx := strings.LastIndexByte(name, '.'); idx >= 0 {
		name = name[idx+1:]
	}
	return name, name != ""
}

// inFromTableRegion 判断 tokens[idx] 是否位于 FROM 表名区域（FROM 与下一子句关键字之间、括号外）。
func inFromTableRegion(tokens []token, fromIdx, idx int) bool {
	depth := 0
	for i := fromIdx + 1; i < idx; i++ {
		t := tokens[i]
		if t.kind == tkSymbol {
			switch t.text {
			case "(":
				depth++
			case ")":
				if depth > 0 {
					depth--
				}
			}
			continue
		}
		if depth == 0 && t.kind == tkWord && clauseEndKeywords[strings.ToUpper(t.text)] {
			return false
		}
	}
	return depth == 0
}

// isIdentifierToken 判断 token 是否可作为标识符：普通词或反引号包裹的名字。
func isIdentifierToken(t token) bool {
	if t.kind == tkWord {
		return true
	}
	return t.kind == tkString && len(t.text) >= 2 && t.text[0] == '`' && t.text[len(t.text)-1] == '`'
}

// identifierText 提取标识符 token 的名字文本（去除反引号）。
func identifierText(t token) string {
	if t.kind == tkString {
		return t.text[1 : len(t.text)-1]
	}
	return t.text
}

// parseFromTableName 解析 FROM 后的表名与别名，返回表名原文与解析结束下标。
// 支持 db.table 与 t AS alias / t alias 形式，表名/库名允许反引号包裹。
func parseFromTableName(tokens []token, start int) (name string, next int, ok bool) {
	i := start
	if i >= len(tokens) || !isIdentifierToken(tokens[i]) {
		return "", i, false
	}
	parts := []string{identifierText(tokens[i])}
	i++
	// db . table 或 db . schema . table
	for i+1 < len(tokens) && tokens[i].kind == tkSymbol && tokens[i].text == "." &&
		isIdentifierToken(tokens[i+1]) {
		parts = append(parts, identifierText(tokens[i+1]))
		i += 2
	}
	name = strings.Join(parts, ".")
	// 别名：t AS alias 或 t alias
	if i < len(tokens) {
		if tokens[i].kind == tkWord && strings.EqualFold(tokens[i].text, "AS") {
			if i+1 < len(tokens) && isIdentifierToken(tokens[i+1]) {
				i += 2
			} else {
				return name, i, true
			}
		} else if isIdentifierToken(tokens[i]) && !clauseEndKeywords[strings.ToUpper(tokens[i].text)] {
			i++ // 隐式别名
		}
	}
	return name, i, true
}

// HasLimitToken 判断语句中是否已包含 LIMIT 子句（字符串字面量内的 LIMIT 不计入）。
func HasLimitToken(stmt string) bool {
	for _, t := range tokenize(stmt) {
		if t.kind == tkWord && strings.EqualFold(t.text, "LIMIT") {
			return true
		}
	}
	return false
}

// IsExplainStatement 判断语句是否为 EXPLAIN 前缀。
func IsExplainStatement(stmt string) bool {
	tokens := compactTokens(tokenize(stmt))
	return len(tokens) > 0 && tokens[0].kind == tkWord && strings.EqualFold(tokens[0].text, "EXPLAIN")
}
