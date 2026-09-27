import { TestBed } from '@angular/core/testing';
import { AboutTabComponent } from './about-tab.component';

describe('AboutTabComponent', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({});
  });

  function createFixture() {
    const fixture = TestBed.createComponent(AboutTabComponent);
    fixture.detectChanges();
    return fixture;
  }

  it('根容器为 .detail-content，分区标题为 .section-title，不再使用 .card 盒式容器', () => {
    const fixture = createFixture();
    const root = fixture.nativeElement as HTMLElement;

    expect(root.querySelector('.detail-content')).not.toBeNull();
    expect(root.querySelector('.about-tab')).toBeNull();
    expect(root.querySelector('.card')).toBeNull();
    expect(root.querySelector('.card-title')).toBeNull();

    const titles = Array.from(root.querySelectorAll('.section-title')).map((el) =>
      (el.textContent ?? '').trim()
    );
    expect(titles).toEqual(['项目信息', '技术栈']);
  });

  it('品牌区展示 logo、名称、slogan 与版本 chip，缺省版本显示 Dev', () => {
    const fixture = createFixture();
    const root = fixture.nativeElement as HTMLElement;

    expect(root.querySelector('.brand-logo')).not.toBeNull();
    expect(root.textContent).toContain('运维信息表');
    expect(root.textContent).toContain('你知道的，懒才是第一生产力');
    expect(root.querySelector('.version-chip')?.textContent?.trim()).toBe('Dev');
  });

  it('版本与构建时间输入绑定到版本 chip 与项目信息 5 项，构建时间仅保留年月日', () => {
    const fixture = createFixture();
    fixture.componentRef.setInput('latestVersion', 'v1.2.3');
    fixture.componentRef.setInput('latestBuildDate', '2026-09-27 10:00');
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;

    expect(root.querySelector('.version-chip')?.textContent?.trim()).toBe('v1.2.3');
    const values = Array.from(root.querySelectorAll('.info-value')).map((el) =>
      (el.textContent ?? '').trim()
    );
    expect(values).toEqual([
      'OpsBoard 运维看板',
      'OpsBoard Dev Team',
      'jianghe',
      'v1.2.3',
      '2026-09-27',
    ]);
  });

  it('技术栈展示 3 组共 12 个 chip', () => {
    const fixture = createFixture();
    const root = fixture.nativeElement as HTMLElement;

    expect(root.querySelectorAll('.stack-group').length).toBe(3);
    const chips = Array.from(root.querySelectorAll('.stack-chip')).map((el) =>
      (el.textContent ?? '').trim()
    );
    expect(chips.length).toBe(12);
    expect(chips).toContain('Angular 21');
    expect(chips).toContain('GoFrame v2');
    expect(chips).toContain('Vitest');
  });
});
