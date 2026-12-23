import { afterEach, describe, expect, it, vi } from 'vitest';

// Stand-ins: the button only has to hand out its click handler, and the form
// and view are covered elsewhere.
const { buttons, updateForm } = vi.hoisted(() => ({
  buttons: [] as any[],
  updateForm: vi.fn(),
}));
vi.mock('ol-ext/control/Button', () => ({
  default: class {
    constructor(options: any) {
      buttons.push(options);
    }
  },
}));
vi.mock('ol-ext/control/Bar', () => ({ default: class {} }));
vi.mock('../helpers', () => ({ updateForm }));
vi.mock('./view', () => ({ zoomToExtent: vi.fn() }));
vi.mock('../icons', () => ({ icons: {}, buttonIcon: () => '' }));

import { setUploadControl } from './upload-dialog';

class FakeDialog extends EventTarget {
  returnValue = '';
  textarea = { value: '{"type":"Point","coordinates":[0,0]}' };
  showModal() {}
  querySelector(selector: string) {
    return selector === 'textarea' ? this.textarea : null;
  }
  closeWith(value: string) {
    this.returnValue = value;
    this.dispatchEvent(new Event('close'));
  }
}

function fakeMap() {
  const source = { clear: vi.fn(), addFeatures: vi.fn() };
  return {
    source,
    contents: { upload: 'true' },
    i18n: { control: {}, messages: {} },
    vector: { getSource: () => source },
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('setUploadControl', () => {
  it('loads features into the map that opened the shared dialog only', () => {
    const dialog = new FakeDialog();
    vi.stubGlobal('document', { getElementById: () => dialog });
    const replaced = fakeMap();
    const current = fakeMap();
    const editbar = { addControl: vi.fn() } as any;
    setUploadControl(replaced, editbar);
    setUploadControl(current, editbar);

    buttons[1].handleClick();
    dialog.closeWith('load');
    expect(replaced.source.addFeatures).not.toHaveBeenCalled();
    expect(current.source.addFeatures).toHaveBeenCalledOnce();

    // cancelling loads nothing, and earlier handlers are gone
    buttons[1].handleClick();
    dialog.closeWith('cancel');
    buttons[1].handleClick();
    dialog.closeWith('load');
    expect(current.source.addFeatures).toHaveBeenCalledTimes(2);
  });
});
