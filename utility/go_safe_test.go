// @file utility/go_safe_test.go
// @description 后台任务 panic 防护的单元测试。
// 覆盖：panic 被 recover 不崩进程、recorder 被调用、recorder 缺失安全降级、
// recorder 自身 panic 不传播、panic 后外层逻辑可继续。

package utility

import (
	"errors"
	"strings"
	"testing"
	"time"
)

type recordedPanic struct {
	message string
	stack   string
}

func waitRecorded(t *testing.T, ch <-chan recordedPanic) recordedPanic {
	t.Helper()
	select {
	case got := <-ch:
		return got
	case <-time.After(2 * time.Second):
		t.Fatal("等待 recorder 回调超时")
		return recordedPanic{}
	}
}

func waitDone(t *testing.T, done <-chan struct{}) {
	t.Helper()
	select {
	case <-done:
	case <-time.After(2 * time.Second):
		t.Fatal("等待 goroutine 收尾超时")
	}
}

func TestGoSafe_RecoversPanicAndRecords(t *testing.T) {
	rec := make(chan recordedPanic, 1)
	SetPanicRecorder(func(message, stack string) {
		rec <- recordedPanic{message: message, stack: stack}
	})
	defer SetPanicRecorder(nil)

	GoSafe(func() {
		panic("boom")
	})

	got := waitRecorded(t, rec)
	if !strings.Contains(got.message, "后台任务 panic") {
		t.Errorf("message 应包含固定前缀，实际 %q", got.message)
	}
	if !strings.Contains(got.message, "boom") {
		t.Errorf("message 应包含 panic 值，实际 %q", got.message)
	}
	if got.stack == "" {
		t.Error("stack 不应为空")
	}
}

func TestGoSafe_NoRecorderDegradesSafely(t *testing.T) {
	SetPanicRecorder(nil)
	defer SetPanicRecorder(nil)

	done := make(chan struct{})
	GoSafe(func() {
		defer close(done)
		panic("no recorder")
	})

	waitDone(t, done)
	time.Sleep(50 * time.Millisecond)
}

func TestGoSafe_ContinuesAfterPanic(t *testing.T) {
	rec := make(chan recordedPanic, 2)
	SetPanicRecorder(func(message, stack string) {
		rec <- recordedPanic{message: message, stack: stack}
	})
	defer SetPanicRecorder(nil)

	GoSafe(func() {
		panic("first")
	})
	waitRecorded(t, rec)

	done := make(chan struct{})
	GoSafe(func() {
		close(done)
	})
	waitDone(t, done)
}

func TestReportPanic_RecorderPanicNotPropagated(t *testing.T) {
	SetPanicRecorder(func(message, stack string) {
		panic("recorder boom")
	})
	defer SetPanicRecorder(nil)

	ReportPanic("boom")
}

func TestSafeErrFunc_ConvertsPanicToError(t *testing.T) {
	rec := make(chan recordedPanic, 1)
	SetPanicRecorder(func(message, stack string) {
		rec <- recordedPanic{message: message, stack: stack}
	})
	defer SetPanicRecorder(nil)

	err := SafeErrFunc(func() error {
		panic("err boom")
	})()
	if err == nil {
		t.Fatal("panic 应转换为 error 返回")
	}
	if !strings.Contains(err.Error(), "err boom") {
		t.Errorf("error 应包含 panic 值，实际 %q", err.Error())
	}
	got := waitRecorded(t, rec)
	if !strings.Contains(got.message, "err boom") {
		t.Errorf("message 应包含 panic 值，实际 %q", got.message)
	}
}

func TestSafeErrFunc_KeepsNormalSemantics(t *testing.T) {
	SetPanicRecorder(nil)
	defer SetPanicRecorder(nil)

	if err := SafeErrFunc(func() error { return nil })(); err != nil {
		t.Errorf("正常回调应原样返回 nil，实际 %v", err)
	}

	sentinel := errors.New("biz error")
	if err := SafeErrFunc(func() error { return sentinel })(); !errors.Is(err, sentinel) {
		t.Errorf("正常回调的 error 应原样返回，实际 %v", err)
	}
}
