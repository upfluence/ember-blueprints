import Helper from '@ember/component/helper';

export interface <%= options.entity.pascalizedName %>Signature {
  Args: { Named: Record<string, never>; Positional: [string] };
  Return: string;
}

export default class <%= options.entity.pascalizedName %>Helper extends Helper<<%= options.entity.pascalizedName %>Signature> {
  compute([value]: <%= options.entity.pascalizedName %>Signature['Args']['Positional']): string {
    return value;
  }
}
