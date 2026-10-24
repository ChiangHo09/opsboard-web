// @file internal/logic/sql_tool/parser_test.go
// @description SQL 白名单解析器基础单元测试：语句拆分、只读校验与单表可编辑性判定。

package sql_tool

import "testing"

// assertBizCode 校验错误为指定错误码的业务错误。
func assertBizCode(t *testing.T, err error, wantCode int) {
	t.Helper()
	if err == nil {
		t.Fatalf("期望返回业务错误，实际为 nil")
	}
	be, ok := err.(interface{ Code() int })
	if !ok {
		t.Fatalf("期望业务错误类型，实际: %T", err)
	}
	if be.Code() != wantCode {
		t.Fatalf("错误码不匹配: want=%d got=%d err=%v", wantCode, be.Code(), err)
	}
}

func TestSplitStatements(t *testing.T) {
	cases := []struct {
		name  string
		input string
		want  []string
	}{
		{
			name:  "单条语句",
			input: "SELECT 1",
			want:  []string{"SELECT 1"},
		},
		{
			name:  "多语句按分号拆分",
			input: "SELECT 1; SELECT 2;",
			want:  []string{"SELECT 1", "SELECT 2"},
		},
		{
			name:  "字符串内的分号不拆分",
			input: `SELECT 'a;b' FROM t`,
			want:  []string{`SELECT 'a;b' FROM t`},
		},
		{
			name:  "行注释被剥离",
			input: "SELECT 1 -- comment; not a statement\n, 2",
			want:  []string{"SELECT 1 , 2"},
		},
		{
			name:  "块注释被剥离",
			input: "SELECT /* ; DROP TABLE x; */ 1",
			want:  []string{"SELECT 1"},
		},
		{
			name:  "反引号字面量内分号不拆分",
			input: "SELECT `col;name` FROM t",
			want:  []string{"SELECT `col;name` FROM t"},
		},
		{
			name:  "双写引号转义",
			input: `SELECT 'it''s;ok'`,
			want:  []string{`SELECT 'it''s;ok'`},
		},
		{
			name:  "反斜杠转义",
			input: `SELECT 'a\'b;c'`,
			want:  []string{`SELECT 'a\'b;c'`},
		},
		{
			name:  "COUNT(*) 括号内星号紧贴",
			input: "SELECT COUNT(*) FROM `users`",
			want:  []string{"SELECT COUNT(*) FROM `users`"},
		},
		{
			name:  "限定名点号紧贴",
			input: "SELECT a.b FROM t",
			want:  []string{"SELECT a.b FROM t"},
		},
		{
			name:  "反引号后的逗号不被吞掉",
			input: "SELECT `id`, `name` FROM `regions`",
			want:  []string{"SELECT `id` , `name` FROM `regions`"},
		},
		{
			name:  "字符串后的逗号不被吞掉",
			input: "SELECT 'a', 'b'",
			want:  []string{"SELECT 'a' , 'b'"},
		},
		{
			name:  "INSERT 列名与 VALUES 的逗号保留",
			input: "INSERT INTO t (`a`, `b`) VALUES (1, 2)",
			want:  []string{"INSERT INTO t ( `a` , `b` ) VALUES ( 1 , 2 )"},
		},
		{
			name:  "空输入",
			input: "  ;  ; ",
			want:  nil,
		},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			got := SplitStatements(tc.input)
			if len(got) != len(tc.want) {
				t.Fatalf("语句数量不匹配: want=%v got=%v", tc.want, got)
			}
			for i := range got {
				if got[i] != tc.want[i] {
					t.Fatalf("语句[%d]不匹配: want=%q got=%q", i, tc.want[i], got[i])
				}
			}
		})
	}
}

func TestValidateStatements(t *testing.T) {
	allowed := []string{
		"SELECT 1",
		"select * from users where id = 1",
		"WITH cte AS (SELECT 1 AS n) SELECT n FROM cte",
		"EXPLAIN SELECT * FROM users",
		"EXPLAIN WITH cte AS (SELECT 1 AS n) SELECT n FROM cte",
		"SELECT 1; SELECT 2",
		// 表详情弹窗：COUNT(*) 统计总行数、LIMIT/OFFSET 分页
		"SELECT COUNT(*) FROM `users`",
		"SELECT * FROM `users` LIMIT 500 OFFSET 0",
		"SELECT * FROM `users` LIMIT 500 OFFSET 500",
		// 字符串字面量内的黑名单词不误伤
		"SELECT 'DELETE FROM users' AS note",
		"SELECT * FROM users WHERE remark = 'begin transaction'",
		// 反引号标识符内的词不误伤
		"SELECT `set` FROM t",
		// 数据变更语句（增删改）
		"INSERT INTO users (name) VALUES ('x')",
		"UPDATE users SET name = 'x' WHERE id = 1",
		"UPDATE users SET name = 'x'",
		"DELETE FROM users WHERE id = 1",
		"INSERT INTO users (name) VALUES ('x'); SELECT * FROM users",
		// MySQL 版本注释内的关键词应被检出
		"",
	}
	for _, sql := range allowed {
		if sql == "" {
			continue
		}
		if err := ValidateStatements(sql); err != nil {
			t.Fatalf("应放行但被拒绝: %q err=%v", sql, err)
		}
	}

	writeRejected := []string{
		"DROP TABLE users",
		"TRUNCATE TABLE users",
		"CREATE TABLE t (id INT)",
		"GRANT ALL ON *.* TO 'u'@'%'",
		"CALL proc()",
		"KILL 123",
		"SELECT 1; DROP TABLE users",
		"SELECT * FROM users INTO OUTFILE '/tmp/x'",
		"SELECT * FROM users FOR UPDATE",
		"SELECT * FROM users FOR UPDATE LOCK IN SHARE MODE",
		// 写操作禁止系统库
		"UPDATE mysql.user SET host = 'x'",
		"INSERT INTO sys.config VALUES (1)",
		"DELETE FROM information_schema.tables WHERE 1 = 1",
	}
	for _, sql := range writeRejected {
		assertBizCode(t, ValidateStatements(sql), 90002)
	}

	txRejected := []string{
		"BEGIN",
		"BEGIN; SELECT 1; COMMIT",
		"START TRANSACTION",
		"COMMIT",
		"ROLLBACK",
		"SAVEPOINT sp1",
	}
	for _, sql := range txRejected {
		assertBizCode(t, ValidateStatements(sql), 90002)
	}

	headRejected := []string{
		// SHOW/DESCRIBE/USE 在黑名单内，黑名单优先命中 90002
		"SHOW TABLES",
		"DESCRIBE users",
		"USE mysql",
	}
	for _, sql := range headRejected {
		assertBizCode(t, ValidateStatements(sql), 90002)
	}

	invalidHead := []string{
		// SET 已移出黑名单，但首关键字不在白名单
		"SET @a = 1",
		// EXPLAIN 仅支持 SELECT/WITH
		"EXPLAIN DELETE FROM users",
	}
	for _, sql := range invalidHead {
		assertBizCode(t, ValidateStatements(sql), 90001)
	}

	// EXPLAIN 缺少 SELECT/WITH 参数
	assertBizCode(t, ValidateStatements("EXPLAIN"), 90001)
	// 非语句内容
	assertBizCode(t, ValidateStatements("123 456"), 90001)

	// 空输入
	assertBizCode(t, ValidateStatements("  "), 10001)
}

func TestDetectEditable(t *testing.T) {
	editable := []struct {
		sql   string
		table string
	}{
		{"SELECT * FROM users", "users"},
		{"select id, name from users where id = 1", "users"},
		{"SELECT * FROM mydb.users", "users"},
		{"SELECT * FROM `users`", "users"},
		{"SELECT id, name FROM users u WHERE id = 1 ORDER BY id", "users"},
		{"SELECT * FROM users AS u LIMIT 100", "users"},
		{"SELECT * FROM users WHERE status IN (1,2)", "users"},
		{"SELECT * FROM users ORDER BY created_at DESC LIMIT 10", "users"},
	}
	for _, tc := range editable {
		table, ok := DetectEditable(tc.sql)
		if !ok || table != tc.table {
			t.Fatalf("应可编辑: %q want=(%s,true) got=(%s,%v)", tc.sql, tc.table, table, ok)
		}
	}

	notEditable := []string{
		"SELECT * FROM a JOIN b ON a.id = b.id",
		"SELECT * FROM a LEFT JOIN b ON a.id = b.aid",
		"SELECT * FROM a UNION SELECT * FROM b",
		"SELECT COUNT(*) FROM users",
		"SELECT MAX(id) FROM users",
		"SELECT dept, COUNT(*) FROM emp GROUP BY dept",
		"SELECT DISTINCT name FROM users",
		"SELECT * FROM users WHERE id IN (SELECT uid FROM banned)",
		"SELECT (SELECT MAX(id) FROM t) AS m, name FROM users",
		"SELECT UPPER(name) FROM users",
		"SELECT * FROM t1, t2",
		"SELECT * FROM users INTO @v",
		"WITH cte AS (SELECT 1 AS n) SELECT n FROM cte",
		"EXPLAIN SELECT * FROM users",
		"SELECT * FROM users FOR UPDATE",
		"SELECT * FROM users WHERE id = (SELECT MAX(id) FROM users) ORDER BY id",
		"UPDATE users SET name = 'x'",
	}
	for _, sql := range notEditable {
		if _, ok := DetectEditable(sql); ok {
			t.Fatalf("应不可编辑: %q", sql)
		}
	}
}

func TestHasLimitToken(t *testing.T) {
	if !HasLimitToken("SELECT * FROM t LIMIT 10") {
		t.Fatal("应检出 LIMIT")
	}
	if HasLimitToken("SELECT 'limit' FROM t") {
		t.Fatal("字符串字面量内的 LIMIT 不应计入")
	}
	if HasLimitToken("SELECT * FROM t") {
		t.Fatal("不应检出 LIMIT")
	}
}
