import { setupTest } from 'ember-qunit';
import { module, test } from 'qunit';

import type <%= options.entity.pascalizedName %>Service from '<%= options.addon.name %>/services/<%= options.entity.name %>';

module('Unit | Service | <%= options.entity.name %>', function (hooks) {
  setupTest(hooks);

  test('it exists', function (assert) {
    const service = this.owner.lookup('service:<%= options.entity.name %>') as <%= options.entity.pascalizedName %>Service;
    assert.ok(service);
  });
});
