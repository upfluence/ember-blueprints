import { render } from '@ember/test-helpers';

import { hbs } from 'ember-cli-htmlbars';
import { setupRenderingTest } from 'ember-qunit';
import { module, test } from 'qunit';

module('Integration | Component | <%= options.entity.name %>', function (hooks) {
  setupRenderingTest(hooks);

  test('it renders', async function (assert) {
    await render(hbs`<<%= options.entity.doubleColonizedName %>>Example</<%= options.entity.doubleColonizedName %>>`);
    assert.dom().hasText('Example');
  });
});
