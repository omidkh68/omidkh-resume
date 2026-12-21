import { SceneBridge } from './scene-bridge';

describe('SceneBridge phone intro', () => {
  it('plays the automatic approach once only', () => {
    const b = new SceneBridge();
    expect(b.playPhoneIntro()).toBe(true);
    expect(b.phoneEngaged()).toBe(true);
    expect(b.playPhoneIntro()).toBe(false);
  });

  it('Back to desk does not allow the intro to retrigger', () => {
    const b = new SceneBridge();
    b.playPhoneIntro();
    b.leavePhone();
    expect(b.phoneEngaged()).toBe(false);
    expect(b.playPhoneIntro()).toBe(false);
    expect(b.phoneEngaged()).toBe(false);
  });

  it('can re-enter the phone view explicitly after leaving', () => {
    const b = new SceneBridge();
    b.leavePhone();
    b.engagePhone();
    expect(b.phoneEngaged()).toBe(true);
  });

  it('is active only when ready, and reports why it failed', () => {
    const b = new SceneBridge();
    expect(b.active()).toBe(false);
    b.ready();
    expect(b.active()).toBe(true);
    b.fail('context');
    expect(b.active()).toBe(false);
    expect(b.failure()).toBe('context');
    b.begin();
    expect(b.failure()).toBeNull();
  });
});
