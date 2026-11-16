import { hbs } from 'ember-cli-htmlbars';

export default {
  title: 'Components/<%= options.entity.doubleColonizedName %>',
  component: '<%= options.entity.name %>'
};

const Template = (args) => ({
  context: args,
  template: hbs`<<%= options.entity.doubleColonizedName %> />`
});

export const Default = Template.bind({});
Default.args = {};
