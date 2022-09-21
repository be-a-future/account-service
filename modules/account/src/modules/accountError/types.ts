import { objectType } from 'nexus';

export type IAccountError = { key: string; message: string; messageLocal: string };

export const AccountError = objectType({
  name: 'AccountError',
  definition(t) {
    t.nonNull.string('key');
    t.nonNull.string('message');
    t.nonNull.string('messageLocal');
  },
});
