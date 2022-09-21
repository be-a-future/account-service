const attributeSelections = (attributes: string[]) =>
  attributes.map((attribute) => ({
    kind: 'Field',
    name: {
      kind: 'Name',
      value: attribute,
    },
    arguments: [],
    directives: [],
  }));

export const searchResultInfoMock = (attributes?: string[]) => {
  return {
    fieldNodes: [
      {
        node: {
          selectionSet: {
            selections: [
              {
                kind: 'InlineFragment',
                typeCondition: {
                  kind: 'NamedType',
                  name: {
                    kind: 'Name',
                    value: 'SearchSuccess',
                  },
                },
                directives: [],
                selectionSet: {
                  kind: 'SelectionSet',
                  selections: [
                    {
                      kind: 'Field',
                      name: {
                        kind: 'Name',
                        value: '__typename',
                      },
                      arguments: [],
                      directives: [],
                    },
                    {
                      kind: 'Field',
                      name: {
                        kind: 'Name',
                        value: 'type',
                      },
                      arguments: [],
                      directives: [],
                    },
                    {
                      kind: 'Field',
                      name: {
                        kind: 'Name',
                        value: 'result',
                      },
                      arguments: [],
                      directives: [],
                      selectionSet: {
                        kind: 'SelectionSet',
                        selections: attributes ? attributeSelections(attributes) : undefined,
                      },
                    },
                  ],
                },
              },
              {
                kind: 'InlineFragment',
                typeCondition: {
                  kind: 'NamedType',
                  name: {
                    kind: 'Name',
                    value: 'AccountError',
                  },
                },
                directives: [],
                selectionSet: {
                  kind: 'SelectionSet',
                  selections: [
                    {
                      kind: 'Field',
                      name: {
                        kind: 'Name',
                        value: '__typename',
                      },
                      arguments: [],
                      directives: [],
                    },
                    {
                      kind: 'Field',
                      name: {
                        kind: 'Name',
                        value: 'type',
                      },
                      arguments: [],
                      directives: [],
                    },
                    {
                      kind: 'Field',
                      name: {
                        kind: 'Name',
                        value: 'key',
                      },
                      arguments: [],
                      directives: [],
                    },
                    {
                      kind: 'Field',
                      name: {
                        kind: 'Name',
                        value: 'message',
                      },
                      arguments: [],
                      directives: [],
                    },
                    {
                      kind: 'Field',
                      name: {
                        kind: 'Name',
                        value: 'messageLocal',
                      },
                      arguments: [],
                      directives: [],
                    },
                  ],
                },
              },
            ],
          },
        },
      },
    ],
  };
};
