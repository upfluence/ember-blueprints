import { modifier } from 'ember-modifier';

export interface <%= options.entity.pascalizedName %>Signature {
  Element: HTMLElement;
  Args: { Named: Record<string, never>; Positional: [] };
}

export default modifier(function <%= options.entity.camelizedName %>(
  _element: <%= options.entity.pascalizedName %>Signature['Element'],
  _positional: <%= options.entity.pascalizedName %>Signature['Args']['Positional'],
  _named: <%= options.entity.pascalizedName %>Signature['Args']['Named']
): void {});
