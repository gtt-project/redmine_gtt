import { describe, expect, it } from 'vitest';

import { pluginSettingsFor } from './styles';

describe('pluginSettingsFor', () => {
  it('parses the settings once and again when they change', () => {
    const map = { defaults: { pluginSettings: '{"status_1":"#ff0000"}' } };
    const settings = pluginSettingsFor(map);
    expect(settings.status_1).toBe('#ff0000');
    expect(pluginSettingsFor(map)).toBe(settings);

    map.defaults.pluginSettings = '{"status_1":"#00ff00"}';
    expect(pluginSettingsFor(map).status_1).toBe('#00ff00');
  });
});
