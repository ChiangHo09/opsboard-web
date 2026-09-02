import { GoNullTimePipe } from './go-null-time.pipe';

describe('GoNullTimePipe', () => {
  const pipe = new GoNullTimePipe();

  it('标准 ISO 时间字符串格式化为 YYYY/MM/DD', () => {
    expect(pipe.transform('2024-06-15T08:30:00Z')).toBe('2024/06/15');
  });

  it('空字符串返回占位符', () => {
    expect(pipe.transform('')).toBe('-');
  });

  it('GoNullString 格式（Valid:false）返回占位符', () => {
    expect(pipe.transform({ String: '', Valid: false })).toBe('-');
  });

  it('GoNullString 格式（Valid:true）正常格式化', () => {
    expect(pipe.transform({ String: '2025-01-10T00:00:00Z', Valid: true })).toBe('2025/01/10');
  });

  it('null 返回占位符', () => {
    expect(pipe.transform(null)).toBe('-');
  });

  it('0001-01-01 零值时间返回占位符', () => {
    expect(pipe.transform('0001-01-01T00:00:00Z')).toBe('-');
  });

  it('自定义占位符', () => {
    expect(pipe.transform(null, '暂无')).toBe('暂无');
  });
});
