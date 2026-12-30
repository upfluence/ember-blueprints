import { hbs } from 'ember-cli-htmlbars';

import <%= options.entity.pascalizedName %> from './<%= options.entity.fileName %>.ts';

export default {
  title: 'Components/<%= options.entity.doubleColonizedName %>',
  component: <%= options.entity.pascalizedName %>,
  render: (args) => ({
    template: hbs`<<%= options.entity.doubleColonizedName %> />`,
    context: args
  }),
  args: {}
};

export const Default = {};
