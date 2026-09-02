import { ChipClassPipe } from './chip-class.pipe';

describe('ChipClassPipe', () => {
  const pipe = new ChipClassPipe();

  it('danger → label-danger', () => {
    expect(pipe.transform('danger')).toBe('label-danger');
  });

  it('success → label-success', () => {
    expect(pipe.transform('success')).toBe('label-success');
  });

  it('warning → label-warning', () => {
    expect(pipe.transform('warning')).toBe('label-warning');
  });

  it('info → label-info', () => {
    expect(pipe.transform('info')).toBe('label-info');
  });

  it('primary → label-purple', () => {
    expect(pipe.transform('primary')).toBe('label-purple');
  });

  it('null / undefined / 未知值返回 label-default', () => {
    expect(pipe.transform(null)).toBe('label-default');
    expect(pipe.transform(undefined)).toBe('label-default');
    expect(pipe.transform('unknown')).toBe('label-default');
  });
});
