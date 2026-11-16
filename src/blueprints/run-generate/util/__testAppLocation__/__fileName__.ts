import { module, test } from 'qunit';

import { <%= options.entity.camelizedName %> } from '<%= options.addon.name %>/utils/<%= options.entity.name %>';

module('Unit | Utility | <%= options.entity.name %>', function () {
  test('it works', function (assert) {
    assert.strictEqual(<%= options.entity.camelizedName %>('Example'), 'Example');
  });
});
