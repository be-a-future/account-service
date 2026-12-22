import { head, Optional, pipe } from '@bafx/utils';
import { GraphQLResolveInfo, Location, NameNode } from 'graphql';

interface ITypeCondition {
  kind: string;
  name: NameNode;
  loc?: Location;
}

export interface INode {
  kind: string;
  name: NameNode;
  arguments?: object;
  directives?: object;
  loc?: Location;
  selectionSet?: ISelectionSet;
  typeCondition?: ITypeCondition;
}

interface ISelectionSet {
  kind: string;
  selections: INode[];
  loc?: Location;
}

const getSuccessNode = (nodes: Optional<INode[]>): Optional<INode> => head((nodes || []).filter((node) => node.typeCondition?.name.value === 'SearchSuccess'));
const getResultSelection = (selections: Optional<INode[]>): Optional<INode> => head((selections || []).filter((node) => node.name.value === 'result'));
const getSelections = (node: Optional<INode>): Optional<INode[]> => node?.selectionSet?.selections;
const mapAttributes = (selections?: Optional<INode[]>) => selections?.map((node) => node.name.value);

// SelectionNode is incorrectly typed
// https://github.com/mercurius-js/mercurius-typescript/issues/69
export const getSearchQueryAttributes = (info: GraphQLResolveInfo): Optional<string[]> =>
  pipe((info.fieldNodes[0] as unknown as { node: INode }).node, getSelections, getSuccessNode, getSelections, getResultSelection, getSelections, mapAttributes);
