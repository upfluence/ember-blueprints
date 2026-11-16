import { helper } from '@ember/component/helper';

export interface <%= options.entity.pascalizedName %>Signature {
  Args: { Named: Record<string, never>; Positional: [string] };
  Return: string;
}

export default helper<<%= options.entity.pascalizedName %>Signature>(function <%= options.entity.camelizedName %>([value]) {
  return value;
});
